import numpy as np
import pandas as pd

df = pd.read_csv("data/clean/tgv_meteo.csv", sep=";")

# 1. Lignes utilisables
base = df[df["temp_moy_c"].notna()]
base = base[base["prevu_nul"] == False]
base = base[base["mois_complet"] == 1].copy()
base["taux"] = base["nb_train_retard_arrivee"] / base["nb_train_prevu"]

# 2. Taux relatif : on enlève l'effet de la liaison, puis du mois
moy_liaison = base.groupby(["gare_depart", "gare_arrivee"])["taux"].transform("mean")
base["taux_rel"] = base["taux"] - moy_liaison
moy_mois = base.groupby("mois_date")["taux_rel"].transform("mean")
base["taux_rel"] = base["taux_rel"] - moy_mois

# 3. Une ligne par (ville, mois)
VARS = ["precip_cumul_mm", "rafale_max_kmh", "temp_moy_c", "nb_jours_gel",
        "nb_jours_neige", "nb_jours_vent_fort", "nb_jours_forte_pluie",
        "nb_jours_canicule"]

regles = {"taux_rel": "mean"}
for v in VARS:
    regles[v] = "first"
agg = base.groupby(["ville_depart", "mois_date"], as_index=False).agg(regles)
agg["mois_num"] = pd.to_datetime(agg["mois_date"]).dt.month

# 4. Écart à la normale (même ville, même mois de l'année)
for v in VARS:
    moy_normale = agg.groupby(["ville_depart", "mois_num"])[v].transform("mean")
    agg[v + "_ecart"] = agg[v] - moy_normale


# 5. Comparaison : 10 % de valeurs les plus basses vs les plus hautes
def comparer(x, y):
    q10 = x.quantile(0.10)
    q90 = x.quantile(0.90)
    bas = y[x <= q10]
    if q90 > q10:
        haut = y[x >= q90]
    else:
        haut = y[x > q10]   # cas où beaucoup de valeurs sont à 0 (neige...)
    diff = haut.mean() - bas.mean()
    t = diff / np.sqrt(haut.var() / len(haut) + bas.var() / len(bas))
    return {"n_bas": len(bas), "n_haut": len(haut),
            "taux_bas (pts)": round(bas.mean() * 100, 2),
            "taux_haut (pts)": round(haut.mean() * 100, 2),
            "ecart (pts)": round(diff * 100, 2), "t": round(t, 2)}


print("Mois analysés (ville x mois) :", len(agg))

print("\n=== VALEUR BRUTE ===")
res = pd.DataFrame({v: comparer(agg[v], agg["taux_rel"]) for v in VARS}).T
print(res)

print("\n=== ECART A LA NORMALE ===")
res = pd.DataFrame({v: comparer(agg[v + "_ecart"], agg["taux_rel"]) for v in VARS}).T
print(res)

print("\n|t| > 2 : écart probablement réel. |t| < 2 : indistinguable du hasard.")