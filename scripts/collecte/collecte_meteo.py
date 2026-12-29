import os
import sys
import json
import time
import unicodedata
import requests
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))
from gares import GARES
from config import (URL_ARCHIVE, VARIABLES_DAILY, DATE_DEBUT, DATE_FIN,
                    TIMEZONE, DOSSIER_RAW, PAUSE_ENTRE_APPELS_S)


def nom_fichier(ville):
    sans_accent = unicodedata.normalize("NFKD", ville).encode("ascii", "ignore").decode()
    nom = sans_accent.lower().replace(" ", "_").replace("-", "_").replace("'", "_")
    return "meteo_" + nom + ".json"


# Une seule coordonnée par ville (on garde la 1re occurrence)
villes = {}
for gare, (ville, lat, lon) in GARES.items():
    if ville not in villes:
        villes[ville] = (lat, lon)

print(len(villes), "villes")
os.makedirs(DOSSIER_RAW, exist_ok=True)

for ville, (lat, lon) in villes.items():
    chemin = os.path.join(DOSSIER_RAW, nom_fichier(ville))

    # On saute les villes déjà collectées
    if os.path.exists(chemin):
        print(ville, ": déjà là")
        continue

    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": DATE_DEBUT,
        "end_date": DATE_FIN,
        "daily": ",".join(VARIABLES_DAILY),
        "timezone": TIMEZONE,
    }
    data = requests.get(URL_ARCHIVE, params=params).json()

    # Si l'API renvoie une erreur, on n'enregistre rien et on s'arrête
    if "daily" not in data:
        print(ville, ": ÉCHEC", data)
        sys.exit("Collecte météo interrompue, relance plus tard.")

    brut = {
        "ville": ville,
        "periode": {"debut": DATE_DEBUT, "fin": DATE_FIN},
        "reponse_api": data,
    }
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump(brut, f, ensure_ascii=False)

    print(ville, ": OK")
    time.sleep(PAUSE_ENTRE_APPELS_S)

nb = len([f for f in os.listdir(DOSSIER_RAW) if f.startswith("meteo_") and f.endswith(".json")])
print("Terminé :", nb, "fichiers météo")