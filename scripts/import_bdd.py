import os
import sys
from pathlib import Path

import pandas as pd
import pymysql
from dotenv import load_dotenv

sys.path.append(str(Path(__file__).resolve().parent))
from gares import GARES, ETRANGERES

RACINE = Path(__file__).resolve().parent.parent
load_dotenv(RACINE / ".env")

# Colonnes de la table tgv et clé qui identifie une ligne
COLS_TGV = ["mois", "service", "gare_depart_id", "gare_arrivee_id", "duree_moyenne",
            "nb_train_prevu", "nb_annulation", "nb_train_depart_retard",
            "retard_moyen_depart", "retard_moyen_tous_trains_depart",
            "nb_train_retard_arrivee", "retard_moyen_arrivee",
            "retard_moyen_tous_trains_arrivee", "commentaires_retard_arrivee",
            "nb_train_retard_sup_15", "retard_moyen_trains_retard_sup15",
            "nb_train_retard_sup_30", "nb_train_retard_sup_60",
            "prct_cause_externe", "prct_cause_infra", "prct_cause_gestion_trafic",
            "prct_cause_materiel_roulant", "prct_cause_gestion_gare",
            "prct_cause_prise_en_charge_voyageurs", "prevu_nul"]
CLES_TGV = ["mois", "service", "gare_depart_id", "gare_arrivee_id"]

# Colonnes de la table meteo_mensuelle et clé qui identifie une ligne
COLS_METEO = ["ville_id", "mois", "precip_cumul_mm", "pluie_cumul_mm", "temp_moy_c",
              "rafale_max_kmh", "nb_jours_gel", "nb_jours_canicule",
              "nb_jours_forte_pluie", "nb_jours_vent_fort", "nb_jours_neige",
              "nb_jours_mesures", "nb_jours_neige_marquee", "mois_complet"]
CLES_METEO = ["ville_id", "mois"]

# Colonnes entières : entiers "nullables" pour que les manques restent NULL (et non 12.0)
INT_TGV = ["duree_moyenne", "nb_train_prevu", "nb_annulation", "nb_train_depart_retard",
           "nb_train_retard_arrivee", "nb_train_retard_sup_15",
           "nb_train_retard_sup_30", "nb_train_retard_sup_60", "prevu_nul"]
INT_METEO = ["nb_jours_gel", "nb_jours_canicule", "nb_jours_forte_pluie",
             "nb_jours_vent_fort", "nb_jours_neige", "nb_jours_mesures",
             "nb_jours_neige_marquee", "mois_complet"]


def en_python(valeur):
    """Valeur pandas/numpy -> type Python natif ; valeur manquante -> None (NULL)."""
    if pd.isna(valeur):
        return None
    return valeur.item() if hasattr(valeur, "item") else valeur


def lignes(df, colonnes, entiers):
    """DataFrame -> liste de tuples prêts pour pymysql."""
    d = df[colonnes].copy()
    for c in entiers:
        d[c] = d[c].astype("Int64")
    return [tuple(en_python(v) for v in ligne)
            for ligne in d.itertuples(index=False, name=None)]


def upsert(cur, table, colonnes, rows, cles):
    """INSERT ... ON DUPLICATE KEY UPDATE, par paquets de 1000 lignes."""
    maj = [c for c in colonnes if c not in cles]
    sql = (f"INSERT INTO {table} ({', '.join(colonnes)}) "
           f"VALUES ({', '.join(['%s'] * len(colonnes))}) "
           f"ON DUPLICATE KEY UPDATE " + ", ".join(f"{c}=VALUES({c})" for c in maj))
    for i in range(0, len(rows), 1000):
        cur.executemany(sql, rows[i:i + 1000])


def main():
    # Lecture des CSV propres
    tgv = pd.read_csv(RACINE / "data/clean/tgv_clean.csv", sep=";")
    meteo = pd.read_csv(RACINE / "data/clean/meteo_mois.csv", sep=";")
    print("CSV lus : tgv", len(tgv), "lignes | meteo", len(meteo), "lignes")

    # Lignes TGV qui doivent trouver une météo (celles dont la gare de départ a une ville)
    attendu_join = int(tgv["ville_depart"].notna().sum())

    # Villes et gares, à partir de gares.py
    villes = {}
    for ville, lat, lon in GARES.values():
        villes[ville] = (lat, lon)
    gares = {g: v[0] for g, v in GARES.items()}
    gares.update({g: None for g in ETRANGERES})

    # Contrôle avant import : une gare ou une ville inconnue arrête tout
    manque_gares = (set(tgv["gare_depart"]) | set(tgv["gare_arrivee"])) - set(gares)
    manque_villes = set(meteo["ville"]) - set(villes)
    if manque_gares or manque_villes:
        sys.exit(f"ERREUR : gares absentes de gares.py : {sorted(manque_gares)} ; "
                 f"villes météo absentes : {sorted(manque_villes)}")

    # Connexion à MySQL (paramètres du fichier .env)
    try:
        conn = pymysql.connect(
            host=os.getenv("DB_HOST", "localhost"),
            port=int(os.getenv("DB_PORT", "3306")),
            user=os.getenv("DB_USER", "root"),
            password=os.getenv("DB_PASSWORD", ""),
            database=os.getenv("DB_NAME", "sae_tgv_meteo"),
            charset="utf8mb4")
    except pymysql.err.OperationalError as e:
        sys.exit(f"ERREUR : connexion MySQL impossible ({e.args[1]}). "
                 "Vérifiez que le serveur tourne, le fichier .env, et lancez d'abord sql/create.sql.")

    try:
        with conn.cursor() as cur:
            # 1. Villes
            upsert(cur, "ville", ["nom", "latitude", "longitude"],
                   [(n, la, lo) for n, (la, lo) in villes.items()], ["nom"])
            cur.execute("SELECT nom, id FROM ville")
            ville_id = dict(cur.fetchall())

            # 2. Gares
            upsert(cur, "gare", ["nom", "ville_id"],
                   [(g, ville_id[v] if v else None) for g, v in gares.items()], ["nom"])
            cur.execute("SELECT nom, id FROM gare")
            gare_id = dict(cur.fetchall())

            # 3. TGV
            tgv["mois"] = tgv["mois_date"]
            tgv["gare_depart_id"] = tgv["gare_depart"].map(gare_id)
            tgv["gare_arrivee_id"] = tgv["gare_arrivee"].map(gare_id)
            tgv["prevu_nul"] = tgv["prevu_nul"].astype(int)
            upsert(cur, "tgv", COLS_TGV, lignes(tgv, COLS_TGV, INT_TGV), CLES_TGV)

            # 4. Météo mensuelle
            meteo["ville_id"] = meteo["ville"].map(ville_id)
            meteo["mois"] = meteo["mois_date"]
            upsert(cur, "meteo_mensuelle", COLS_METEO,
                   lignes(meteo, COLS_METEO, INT_METEO), CLES_METEO)
        conn.commit()

        # Contrôles après import : nombre de lignes en base et jointure TGV / météo
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM tgv")
            n_tgv = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM meteo_mensuelle")
            n_meteo = cur.fetchone()[0]
            cur.execute("""SELECT COUNT(*) FROM tgv t
                                                    JOIN gare g ON g.id = t.gare_depart_id
                                                    JOIN meteo_mensuelle m
                                                         ON m.ville_id = g.ville_id AND m.mois = t.mois""")
            n_join = cur.fetchone()[0]
        print(f"En base : tgv {n_tgv} (attendu {len(tgv)}) | "
              f"meteo_mensuelle {n_meteo} (attendu {len(meteo)}) | "
              f"tgv avec météo {n_join} (attendu {attendu_join})")
        if (n_tgv, n_meteo, n_join) != (len(tgv), len(meteo), attendu_join):
            sys.exit("ERREUR : nombre de lignes différent des CSV")
        print("Import terminé sans erreur.")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()