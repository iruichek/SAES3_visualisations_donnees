import sys
from pathlib import Path
sys.path.append(str(Path(__file__).resolve().parent.parent))

import os
import glob
import json
import pandas as pd
from config import (DATE_DEBUT, DATE_FIN, DOSSIER_RAW, DOSSIER_CLEAN,
                    PLAGES_PHYSIQUES, SEUIL_GEL_C, SEUIL_CANICULE_C,
                    SEUIL_FORTE_PLUIE_MM, SEUIL_VENT_FORT_KMH,
                    SEUIL_NEIGE_CM, SEUIL_NEIGE_MARQUEE_CM)

# 1. Chargement des JSON de collecte
morceaux = []
for chemin in sorted(glob.glob(os.path.join(DOSSIER_RAW, "meteo_*.json"))):
    with open(chemin, encoding="utf-8") as f:
        brut = json.load(f)
    if "reponse_api" not in brut:      # on ignore les fichiers de test
        continue
    morceau = pd.DataFrame(brut["reponse_api"]["daily"])
    morceau.insert(0, "ville", brut["ville"])
    morceaux.append(morceau)

df = pd.concat(morceaux, ignore_index=True)
print("Chargement :", len(df), "lignes,", df["ville"].nunique(), "villes")

# 2. Date en vrai datetime + doublons
df = df.rename(columns={"time": "date"})
df["date"] = pd.to_datetime(df["date"])
df = df.drop_duplicates(subset=["ville", "date"])

# 3. Calendrier complet : on ajoute les jours manquants (lignes vides)
calendrier = pd.date_range(DATE_DEBUT, DATE_FIN, freq="D")
index_complet = pd.MultiIndex.from_product(
    [sorted(df["ville"].unique()), calendrier], names=["ville", "date"])
df = df.set_index(["ville", "date"]).reindex(index_complet).reset_index()

# 4. Interpolation des températures seulement (trous de 2 jours max)
for col in ["temperature_2m_max", "temperature_2m_min", "temperature_2m_mean"]:
    df[col] = df.groupby("ville")[col].transform(
        lambda s: s.interpolate(limit=2, limit_area="inside"))

# 5. Valeurs impossibles -> NaN
for col, (vmin, vmax) in PLAGES_PHYSIQUES.items():
    masque = (df[col] < vmin) | (df[col] > vmax)
    df.loc[masque, col] = float("nan")

# 6. Renommage avec les unités
df = df.rename(columns={
    "temperature_2m_max": "temp_max_c", "temperature_2m_min": "temp_min_c",
    "temperature_2m_mean": "temp_moy_c", "precipitation_sum": "precip_mm",
    "rain_sum": "pluie_mm", "snowfall_sum": "neige_cm",
    "wind_speed_10m_max": "vent_max_kmh", "wind_gusts_10m_max": "rafale_max_kmh",
    "weather_code": "code_meteo",
})
df["code_meteo"] = df["code_meteo"].astype("Int64")
df = df.sort_values(["ville", "date"]).reset_index(drop=True)

# 7. Agrégation mensuelle par ville
d = df.copy()
d["mois_date"] = d["date"].dt.to_period("M").dt.to_timestamp()
d["nb_jours_du_mois"] = d["date"].dt.days_in_month

colonnes = ["temp_max_c", "temp_min_c", "temp_moy_c", "precip_mm",
            "pluie_mm", "neige_cm", "vent_max_kmh", "rafale_max_kmh"]
d["jour_mesure"] = d[colonnes].notna().all(axis=1)

d["gel"] = d["temp_min_c"] < SEUIL_GEL_C
d["canicule"] = d["temp_max_c"] >= SEUIL_CANICULE_C
d["forte_pluie"] = d["precip_mm"] >= SEUIL_FORTE_PLUIE_MM
d["vent_fort"] = d["rafale_max_kmh"] >= SEUIL_VENT_FORT_KMH
d["neige"] = d["neige_cm"] > SEUIL_NEIGE_CM
d["neige_marquee"] = d["neige_cm"] >= SEUIL_NEIGE_MARQUEE_CM


def somme(s):
    return s.sum(min_count=1)   # si tout est vide, on garde NaN (et pas 0)


mois = d.groupby(["ville", "mois_date"], as_index=False).agg(
    precip_cumul_mm=("precip_mm", somme),
    pluie_cumul_mm=("pluie_mm", somme),
    temp_moy_c=("temp_moy_c", "mean"),
    rafale_max_kmh=("rafale_max_kmh", "max"),
    nb_jours_gel=("gel", "sum"),
    nb_jours_canicule=("canicule", "sum"),
    nb_jours_forte_pluie=("forte_pluie", "sum"),
    nb_jours_vent_fort=("vent_fort", "sum"),
    nb_jours_neige=("neige", "sum"),
    nb_jours_mesures=("jour_mesure", "sum"),
    nb_jours_du_mois=("nb_jours_du_mois", "first"),
    nb_jours_neige_marquee=("neige_marquee", "sum"),
)
mois["mois_complet"] = (mois["nb_jours_mesures"] == mois["nb_jours_du_mois"]).astype(int)
mois = mois.drop(columns="nb_jours_du_mois")
mois[["precip_cumul_mm", "pluie_cumul_mm", "temp_moy_c"]] = \
    mois[["precip_cumul_mm", "pluie_cumul_mm", "temp_moy_c"]].round(2)
mois["mois_date"] = mois["mois_date"].dt.strftime("%Y-%m-%d")

# 8. Sauvegarde
os.makedirs(DOSSIER_CLEAN, exist_ok=True)
jour = df.copy()
jour["date"] = jour["date"].dt.strftime("%Y-%m-%d")
jour.to_csv(os.path.join(DOSSIER_CLEAN, "meteo_jour.csv"), sep=";", encoding="utf-8", index=False)
mois.to_csv(os.path.join(DOSSIER_CLEAN, "meteo_mois.csv"), sep=";", encoding="utf-8", index=False)
print("Sauvegardé :", len(jour), "lignes jour,", len(mois), "lignes mois")