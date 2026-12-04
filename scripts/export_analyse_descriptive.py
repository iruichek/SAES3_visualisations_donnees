"""Exporte les observations des CSV nettoyés pour l'analyse descriptive."""

import argparse
import csv
from datetime import date
import json
from pathlib import Path


RACINE = Path(__file__).resolve().parents[1]
DONNEES = RACINE / "data" / "clean"
SORTIE = RACINE / "front" / "src" / "data" / "analyse-descriptive.json"

CHAMPS_TGV = (
    "duree_moyenne",
    "nb_train_prevu",
    "nb_annulation",
    "nb_train_depart_retard",
    "retard_moyen_depart",
    "retard_moyen_tous_trains_depart",
    "nb_train_retard_arrivee",
    "retard_moyen_arrivee",
    "retard_moyen_tous_trains_arrivee",
    "nb_train_retard_sup_15",
    "nb_train_retard_sup_60",
    "prct_cause_externe",
    "prct_cause_infra",
    "prct_cause_gestion_trafic",
    "prct_cause_materiel_roulant",
    "prct_cause_gestion_gare",
    "prct_cause_prise_en_charge_voyageurs",
)
CHAMPS_METEO = (
    "precip_cumul_mm",
    "pluie_cumul_mm",
    "temp_moy_c",
    "rafale_max_kmh",
    "nb_jours_gel",
    "nb_jours_canicule",
    "nb_jours_forte_pluie",
    "nb_jours_vent_fort",
    "nb_jours_neige",
    "nb_jours_neige_marquee",
)


def convertir_nombre(texte):
    if not texte.strip():
        return None

    nombre = float(texte)
    return int(nombre) if nombre.is_integer() else nombre


def observations(fichier, champs, colonne_ville, annee):
    with fichier.open(encoding="utf-8-sig", newline="") as entree:
        for ligne in csv.DictReader(entree, delimiter=";"):
            mois = date.fromisoformat(ligne["mois_date"])
            ville = ligne[colonne_ville].strip()
            if mois.year != annee or not ville:
                continue

            valeurs = {champ: convertir_nombre(ligne[champ]) for champ in champs}
            contexte = None
            if colonne_ville == "ville_depart":
                contexte = f"{ligne['gare_depart']} → {ligne['gare_arrivee']} ({ligne['service']})"
                prevus = valeurs["nb_train_prevu"]
                retards = valeurs["nb_train_retard_arrivee"]
                valeurs["taux_retard"] = retards / prevus if prevus and retards is not None else None

            yield {"ville": ville, "date": mois.isoformat(), "contexte": contexte, **valeurs}


def cle_tri(ligne):
    return ligne["date"], ligne["ville"], ligne["contexte"] or ""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--annee", type=int, default=2023)
    parser.add_argument("--sortie", type=Path, default=SORTIE)
    args = parser.parse_args()

    donnees = {
        "tgv": sorted(
            observations(DONNEES / "tgv_clean.csv", CHAMPS_TGV, "ville_depart", args.annee),
            key=cle_tri,
        ),
        "meteo_mensuelle": sorted(
            observations(DONNEES / "meteo_mois.csv", CHAMPS_METEO, "ville", args.annee),
            key=cle_tri,
        ),
    }
    if not all(donnees.values()):
        parser.error(f"Au moins une source ne contient aucune observation pour {args.annee}.")

    sections = []
    for source, lignes in donnees.items():
        contenu = ",\n".join(
            "    " + json.dumps(ligne, ensure_ascii=False, allow_nan=False)
            for ligne in lignes
        )
        sections.append(f'  "{source}": [\n{contenu}\n  ]')

    args.sortie.write_text("{\n" + ",\n".join(sections) + "\n}\n", encoding="utf-8")
    print(f"{args.sortie} : {len(donnees['tgv'])} lignes TGV et "
          f"{len(donnees['meteo_mensuelle'])} lignes météo.")


if __name__ == "__main__":
    main()
