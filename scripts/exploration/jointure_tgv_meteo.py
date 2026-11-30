import pandas as pd

tgv = pd.read_csv("data/clean/tgv_clean.csv", sep=";")
meteo = pd.read_csv("data/clean/meteo_mois.csv", sep=";")

# Même nom de colonne des deux côtés pour fusionner facilement
meteo = meteo.rename(columns={"ville": "ville_depart"})

# Fusion : on garde toutes les lignes TGV
df = tgv.merge(meteo, on=["ville_depart", "mois_date"], how="left")

print("Lignes TGV avant :", len(tgv), "| après :", len(df))
print("Lignes sans météo :", df["temp_moy_c"].isna().sum())

# Sauvegarde
df.to_csv("data/clean/tgv_meteo.csv", index=False, sep=";", encoding="utf-8")

# Corrélation entre météo et taux de retard
base = df[df["temp_moy_c"].notna()]
base = base[base["prevu_nul"] == False]
base = base[base["mois_complet"] == 1]
base["taux_retard"] = base["nb_train_retard_arrivee"] / base["nb_train_prevu"]

cols = ["taux_retard", "precip_cumul_mm", "temp_moy_c",
        "rafale_max_kmh", "nb_jours_gel", "nb_jours_neige"]
print(base[cols].corr()["taux_retard"].round(3))