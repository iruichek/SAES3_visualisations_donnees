"""Fonctions communes aux scripts de graphiques de la page d'accueil.

Les données sont lues dans la base MySQL (même .env que scripts/import_bdd.py).
Les images sont écrites dans api/public/graphiques/ : l'API les sert au navigateur.
"""
import os
import shutil
import textwrap
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # pas de fenêtre : on écrit directement des fichiers PNG
import matplotlib.pyplot as plt
import pandas as pd
import pymysql
from dotenv import load_dotenv

RACINE = Path(__file__).resolve().parents[2]
load_dotenv(RACINE / ".env")
SORTIE = RACINE / "api" / "public" / "graphiques"
COPIE_FRONT = RACINE / "front" / "public" / "graphiques"

SOURCES_SNCF = "Source : SNCF Open Data (régularité mensuelle des TGV, 2018 à 2026)"
SOURCES = SOURCES_SNCF.replace("Source :", "Sources :") + " et Open-Meteo (météo historique)"

COULEURS = {"texte": "#1F2937", "gris": "#6B7280", "gris_clair": "#9CA3AF",
            "grille": "#E5E7EB", "bleu": "#1D4ED8", "bleu_clair": "#93C5FD",
            "neutre": "#9CA3AF", "rouge": "#DC2626"}

MOIS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet",
           "août", "septembre", "octobre", "novembre", "décembre"]


def fr(valeur, decimales=1, signe=False):
    """Nombre au format français : 1,5 (et +1,5 si signe=True)."""
    if round(valeur, decimales) == 0:
        valeur = 0.0   # évite « -0,0 »
    gabarit = f"{{:{'+' if signe else ''}.{decimales}f}}"
    return gabarit.format(valeur).replace(".", ",")


def lire(requete):
    """Exécute une requête SQL et renvoie un DataFrame (nombres en float)."""
    conn = pymysql.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "sae_tgv_meteo"),
        charset="utf8mb4")
    try:
        with conn.cursor() as cur:
            cur.execute(requete)
            lignes = cur.fetchall()
            colonnes = [c[0] for c in cur.description]
    finally:
        conn.close()
    df = pd.DataFrame(lignes, columns=colonnes)
    for c in df.columns:  # MySQL renvoie des Decimal pour les divisions
        if df[c].map(lambda v: type(v).__name__ == "Decimal").any():
            df[c] = pd.to_numeric(df[c], errors="coerce")
    return df


def nouvelle_figure(titre, sous_titre, note, sources=SOURCES):
    """Figure 16/9 avec titre, sous-titre, note de lecture et sources."""
    fig, ax = plt.subplots(figsize=(12, 6.75), dpi=120)
    fig.subplots_adjust(top=0.76, bottom=0.23, left=0.08, right=0.97)
    fig.text(0.06, 0.95, titre, fontsize=22, fontweight="bold",
             color=COULEURS["texte"], ha="left", va="top")
    fig.text(0.06, 0.875, textwrap.fill(sous_titre, 105), fontsize=13,
             color=COULEURS["gris"], ha="left", va="top")
    fig.text(0.06, 0.115, textwrap.fill(note, 130), fontsize=9.5,
             color=COULEURS["gris"], ha="left", va="top")
    fig.text(0.06, 0.03, sources, fontsize=9, color=COULEURS["gris_clair"],
             ha="left", va="top")
    for cote in ("top", "right"):
        ax.spines[cote].set_visible(False)
    ax.grid(axis="y", color=COULEURS["grille"], linewidth=0.8)
    ax.set_axisbelow(True)
    ax.tick_params(colors=COULEURS["texte"], labelsize=11)
    return fig, ax


def sauver(fig, nom):
    """Enregistre la figure dans api/public/graphiques/<nom> et copie vers front/public/graphiques/."""
    SORTIE.mkdir(parents=True, exist_ok=True)
    COPIE_FRONT.mkdir(parents=True, exist_ok=True)
    chemin = SORTIE / nom
    fig.savefig(chemin, dpi=120)
    shutil.copy2(chemin, COPIE_FRONT / nom)
    plt.close(fig)
    print("Image écrite :", chemin)
    return chemin