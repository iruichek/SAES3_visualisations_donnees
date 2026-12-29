import io
import os
import sys
from pathlib import Path

import pandas as pd
import requests

sys.path.append(str(Path(__file__).resolve().parent.parent))
from config import DOSSIER_RAW, TIMEOUT_S

URL = "https://data.sncf.com/api/explore/v2.1/catalog/datasets/regularite-mensuelle-tgv-aqst/exports/csv"
CHEMIN = os.path.join(DOSSIER_RAW, "tgv_complet.csv")

COLONNES_ATTENDUES = {
    "date", "service", "gare_depart", "gare_arrivee", "duree_moyenne",
    "nb_train_prevu", "nb_annulation", "commentaire_annulation",
    "nb_train_depart_retard", "retard_moyen_depart", "retard_moyen_tous_trains_depart",
    "commentaire_retards_depart", "nb_train_retard_arrivee", "retard_moyen_arrivee",
    "retard_moyen_tous_trains_arrivee", "commentaires_retard_arrivee",
    "nb_train_retard_sup_15", "retard_moyen_trains_retard_sup15",
    "nb_train_retard_sup_30", "nb_train_retard_sup_60",
    "prct_cause_externe", "prct_cause_infra", "prct_cause_gestion_trafic",
    "prct_cause_materiel_roulant", "prct_cause_gestion_gare",
    "prct_cause_prise_en_charge_voyageurs",
}
NB_LIGNES_MIN = 10000     # le jeu actuel en fait ~12 900

reponse = requests.get(URL, timeout=TIMEOUT_S)
if reponse.status_code != 200:
    sys.exit(f"Téléchargement SNCF impossible (HTTP {reponse.status_code}).")
df = pd.read_csv(io.StringIO(reponse.text), sep=";")

# Vérifications AVANT d'écraser le fichier brut existant
manquantes = COLONNES_ATTENDUES - set(df.columns)
if manquantes:
    sys.exit(f"Format SNCF modifié, colonnes absentes : {sorted(manquantes)}")
if len(df) < NB_LIGNES_MIN:
    sys.exit(f"Jeu trop petit ({len(df)} lignes, minimum {NB_LIGNES_MIN}) : on n'écrase rien.")

os.makedirs(DOSSIER_RAW, exist_ok=True)
df.to_csv(CHEMIN, index=False, sep=";", encoding="utf-8")

print(df.shape)
print("Dates :", df["date"].min(), "->", df["date"].max())
print(df["service"].value_counts())

gares = sorted(set(df["gare_depart"]) | set(df["gare_arrivee"]))
print(len(gares), "gares")
for g in gares:
    print(g)