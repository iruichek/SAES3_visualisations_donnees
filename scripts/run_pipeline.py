# scripts/run_pipeline.py
# Pipeline complet : TGV + météo. S'arrête au premier échec.
# Lancer depuis la racine : python scripts/run_pipeline.py
import argparse
import subprocess
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent

parser = argparse.ArgumentParser(description="Pipeline TGV + météo")
parser.add_argument("--sans-collecte", action="store_true",
                    help="ne pas re-télécharger les données (TGV et météo)")
args = parser.parse_args()

COLLECTES = [
    ("Collecte TGV",   "scripts/collecte/collecte_tgv.py"),
    ("Collecte météo", "scripts/collecte/collecte_meteo.py"),
]

ETAPES = [
    ("Contrôle des gares", "scripts/qualite/controles_gares.py"),
    ("Nettoyage TGV",      "scripts/nettoyage/nettoyage_tgv.py"),
    ("Contrôles TGV",      "scripts/qualite/controles_tgv.py"),
    ("Exactitude TGV",     "scripts/qualite/exactitude_tgv.py"),
    ("Nettoyage météo",    "scripts/nettoyage/nettoyage_meteo.py"),
    ("Contrôles météo",    "scripts/qualite/controles_meteo.py"),
    ("Import MySQL",       "scripts/import_bdd.py"),
]

if args.sans_collecte:
    print("Collecte ignorée (--sans-collecte).")
else:
    ETAPES = COLLECTES + ETAPES

for nom, script in ETAPES:
    print(f"\n{'=' * 60}\n>>> {nom}  ({script})\n{'=' * 60}", flush=True)
    code = subprocess.run([sys.executable, script], cwd=RACINE).returncode
    if code != 0:
        sys.exit(f"\nÉCHEC à l'étape « {nom} » (code {code}). Pipeline arrêté.")
    print(f">>> {nom} : OK")

print("\nPipeline terminé sans erreur.")