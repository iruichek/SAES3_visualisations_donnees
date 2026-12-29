import sys
from pathlib import Path

import pandas as pd

sys.path.append(str(Path(__file__).resolve().parent.parent))
from config import DATE_DEBUT, DATE_FIN

df = pd.read_csv("data/clean/tgv_clean.csv", sep=";")
erreurs, alertes = 0, 0


def controle(nom, ok, bloquant=True, detail=""):
    global erreurs, alertes
    if ok:
        print(f"  OK       {nom}")
    elif bloquant:
        erreurs += 1
        print(f"  ERREUR   {nom} {detail}")
    else:
        alertes += 1
        print(f"  ALERTE   {nom} {detail}")


print("EXHAUSTIVITE")

# Colonnes indispensables sans trou
colonnes_requises = ["date", "service", "gare_depart", "gare_arrivee",
                     "nb_train_prevu", "nb_annulation", "nb_train_retard_arrivee"]
for col in colonnes_requises:
    controle(f"{col} : aucune valeur manquante", df[col].notna().all(),
             detail=f"({df[col].isna().sum()} manquantes)")
controle("au moins 1000 lignes", len(df) >= 1000, detail=f"({len(df)} lignes)")

# Période couverte et mois manquants, d'après config.py
debut, fin = DATE_DEBUT[:7], DATE_FIN[:7]
controle(f"période {debut} à {fin} couverte",
         df["date"].min() == debut and df["date"].max() == fin,
         detail=f"({df['date'].min()} -> {df['date'].max()})")
nb_mois_attendus = len(pd.period_range(debut, fin, freq="M"))
nb_mois_presents = df["date"].nunique()
controle(f"aucun mois manquant ({nb_mois_attendus} mois attendus)",
         nb_mois_presents == nb_mois_attendus, bloquant=False,
         detail=f"({nb_mois_presents} mois présents)")

# Taux de valeurs manquantes par colonne
print("\nTAUX DE VALEURS MANQUANTES (colonnes ayant au moins un NULL)")
taux = (df.isna().mean() * 100).round(1)
print(taux[taux > 0].sort_values(ascending=False).to_string())

print("\nCOHERENCE")

# Une ligne = un mois + une liaison + un service
cle = ["date", "service", "gare_depart", "gare_arrivee"]
controle("aucun doublon", df.duplicated(subset=cle).sum() == 0)

# Aucun compteur négatif
compteurs = ["nb_train_prevu", "nb_annulation", "nb_train_retard_arrivee",
             "nb_train_retard_sup_15", "nb_train_retard_sup_30",
             "nb_train_retard_sup_60"]
for col in compteurs:
    controle(f"{col} : aucune valeur négative", (df[col].dropna() < 0).sum() == 0)

# Retards et annulations <= trains prévus (lignes sans train prévu exclues)
avec_trains = df[~df["prevu_nul"]]
nb_trop_de_retards = (avec_trains["nb_train_retard_arrivee"] > avec_trains["nb_train_prevu"]).sum()
controle("retards <= trains prévus (hors lignes sans train prévu)", nb_trop_de_retards == 0)
nb_trop_d_annulations = (avec_trains["nb_annulation"] > avec_trains["nb_train_prevu"]).sum()
controle("annulations <= prévus (hors lignes sans train prévu)",
         nb_trop_d_annulations == 0, detail=f"({nb_trop_d_annulations} lignes)")

# Seuils emboîtés : >60 min <= >30 min <= >15 min (lignes sans NULL)
trois_seuils_connus = (df["nb_train_retard_sup_15"].notna()
                       & df["nb_train_retard_sup_30"].notna()
                       & df["nb_train_retard_sup_60"].notna())
pb_60_30 = (trois_seuils_connus
            & (df["nb_train_retard_sup_60"] > df["nb_train_retard_sup_30"])).sum()
pb_30_15 = (trois_seuils_connus
            & (df["nb_train_retard_sup_30"] > df["nb_train_retard_sup_15"])).sum()
controle("retards >60 <= retards >30 (hors NULL)", pb_60_30 == 0, bloquant=False,
         detail=f"({pb_60_30} lignes, {pb_60_30 / trois_seuils_connus.sum():.1%})")
controle("retards >30 <= retards >15 (hors NULL)", pb_30_15 == 0, bloquant=False,
         detail=f"({pb_30_15} lignes)")

# Les 6 causes font environ 100 % (lignes sans répartition ignorées)
colonnes_causes = [c for c in df.columns if c.startswith("prct_cause_")]
somme_causes = df[colonnes_causes].sum(axis=1, min_count=1)
part_ok = somme_causes.dropna().between(99.5, 100.5).mean()
controle("somme des causes proche de 100 % (99,5 à 100,5)", part_ok > 0.95,
         bloquant=False, detail=f"({part_ok:.1%} des lignes)")

# Service et durée plausibles
controle("service = National ou International",
         df["service"].isin(["NATIONAL", "INTERNATIONAL"]).all())
controle("durée moyenne entre 20 et 900 min (hors NULL)",
         df["duree_moyenne"].dropna().between(20, 900).all(), bloquant=False)

print(f"\nRésultat : {erreurs} erreur(s), {alertes} alerte(s)")
sys.exit(1 if erreurs else 0)