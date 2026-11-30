import pandas as pd

tgv = pd.read_csv("data/clean/tgv_clean.csv", sep=";")
meteo = pd.read_csv("data/clean/meteo_mois.csv", sep=";")

print(tgv.shape)
print(tgv[["date", "mois_date", "ville_depart"]].head(3))

print(meteo.shape)
print(meteo.dtypes)
print(meteo.head(3))