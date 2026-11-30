import numpy as np
import pandas as pd

DUREE_MAX = 180
COVID_DEBUT = "2020-03"
COVID_FIN = "2021-06"

VARS = ["precip_cumul_mm", "nb_jours_forte_pluie", "temp_moy_c", "rafale_max_kmh",
        "nb_jours_vent_fort", "nb_jours_neige", "nb_jours_gel", "nb_jours_canicule"]
liaison = ["gare_depart", "gare_arrivee"]

df = pd.read_csv("data/clean/tgv_meteo.csv", sep=";")
meteo = pd.read_csv("data/clean/meteo_mois.csv", sep=";")

# 1. Écart à la normale météo (même ville, même mois de l'année)
meteo = meteo[meteo["mois_complet"] == 1].copy()
meteo["mois_num"] = pd.to_datetime(meteo["mois_date"]).dt.month
for v in VARS:
    moy = meteo.groupby(["ville", "mois_num"])[v].transform("mean")
    meteo[v + "_ecart"] = meteo[v] - moy

cols_ecart = [v + "_ecart" for v in VARS]
ecarts = meteo[["ville", "mois_date"] + cols_ecart]
ecarts = ecarts.rename(columns={"ville": "ville_depart"})

# 2. Lignes TGV utilisables
base = df[df["temp_moy_c"].notna()]
base = base[base["prevu_nul"] == False]
base = base[base["mois_complet"] == 1]
base = base.merge(ecarts, on=["ville_depart", "mois_date"], how="inner")
base["duree_liaison"] = base.groupby(liaison)["duree_moyenne"].transform("median")
base["taux"] = base["nb_train_retard_arrivee"] / base["nb_train_prevu"]

# 3. Lignes à part
longue = (base["duree_liaison"] > DUREE_MAX) | (base["service"] == "INTERNATIONAL")
covid = base["date"].between(COVID_DEBUT, COVID_FIN)
print("Lignes de départ :", len(base))
print("Longue distance :", longue.sum())
print("Période Covid :", covid.sum())


# 4. Comparaison : 10 % de valeurs les plus hautes vs les plus basses
def comparer(x, y):
    q10 = x.quantile(0.10)
    q90 = x.quantile(0.90)
    bas = y[x <= q10]
    if q90 > q10:
        haut = y[x >= q90]
    else:
        haut = y[x > q10]
    if len(bas) < 30 or len(haut) < 30:
        return np.nan, np.nan
    diff = haut.mean() - bas.mean()
    t = diff / np.sqrt(haut.var() / len(haut) + bas.var() / len(bas))
    return diff * 100, t


# 5. Analyse complète sur un sous-ensemble de lignes
def analyser(sub):
    sub = sub.copy()
    moy_liaison = sub.groupby(liaison)["taux"].transform("mean")
    sub["taux_rel"] = sub["taux"] - moy_liaison
    moy_mois = sub.groupby("mois_date")["taux_rel"].transform("mean")
    sub["taux_rel"] = sub["taux_rel"] - moy_mois

    regles = {"taux_rel": "mean"}
    for v in VARS:
        regles[v + "_ecart"] = "first"
    agg = sub.groupby(["ville_depart", "mois_date"], as_index=False).agg(regles)

    out = {}
    for v in VARS:
        ecart, t = comparer(agg[v + "_ecart"], agg["taux_rel"])
        if np.isnan(ecart):
            out[v] = "n/a"
        else:
            out[v] = f"{ecart:+.2f} (t={t:+.1f})"
    return len(sub), len(agg), out


# 6. Les 4 scénarios
scenarios = {
    "1. Toutes": base,
    "2. Sans longue distance": base[~longue],
    "3. Sans Covid": base[~covid],
    "4. Sans les deux": base[~longue & ~covid],
}

resume = {}
for nom, sub in scenarios.items():
    n_lignes, n_mois, out = analyser(sub)
    resume[nom] = out
    print(nom, ":", n_lignes, "lignes /", n_mois, "mois")

print("\nÉcart de taux de retard (points de %) : mois extrêmes vs mois calmes")
print(pd.DataFrame(resume))
print("\n|t| > 2 : écart probablement réel. |t| < 2 : indistinguable du hasard.")