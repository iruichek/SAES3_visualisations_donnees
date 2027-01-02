"""Graphique 3 (nuage de points) : pluie et retards des TGV, quel lien ?

Un point par ville et par mois (précipitations cumulées en mm et taux de retard en %),
avec une droite de tendance linéaire. Trois types de graphiques distincts sur l'accueil :
barres empilées (causes), courbe (évolution), nuage de points (pluie).

    python scripts/graphiques/graphique_pluie.py
"""
import numpy as np
import pandas as pd

from commun import COULEURS, fr, lire, nouvelle_figure, sauver

REQ_TGV = """SELECT mois, ville_depart AS ville, nb_train_prevu, nb_train_retard_arrivee
             FROM v_tgv_meteo
             WHERE ville_depart IS NOT NULL AND prevu_nul = 0
               AND mois_complet = 1 AND nb_train_retard_arrivee IS NOT NULL"""
REQ_METEO = """SELECT v.nom AS ville, m.mois, m.precip_cumul_mm
               FROM meteo_mensuelle m JOIN ville v ON v.id = m.ville_id
               WHERE m.mois_complet = 1 AND m.precip_cumul_mm IS NOT NULL"""


def calculer(tgv, meteo):
    tgv, meteo = tgv.copy(), meteo.copy()
    tgv["mois"] = pd.to_datetime(tgv["mois"])
    meteo["mois"] = pd.to_datetime(meteo["mois"])

    par_ville = tgv.groupby(["ville", "mois"], as_index=False).agg(
        nb_train_prevu=("nb_train_prevu", "sum"),
        nb_train_retard_arrivee=("nb_train_retard_arrivee", "sum"),
    )
    par_ville = par_ville[par_ville["nb_train_prevu"] > 0]
    par_ville["taux_retard"] = (
        par_ville["nb_train_retard_arrivee"] / par_ville["nb_train_prevu"] * 100
    )

    donnees = par_ville.merge(
        meteo[["ville", "mois", "precip_cumul_mm"]],
        on=["ville", "mois"],
        how="inner",
    )
    r = donnees["precip_cumul_mm"].corr(donnees["taux_retard"])
    return donnees, r


def tracer(donnees, r):
    sous_titre = (
        f"Un point par ville et par mois : le lien entre précipitations mensuelles et "
        f"taux de retard est très faible (r = {fr(r, 2)})."
    )
    note = (
        "Lecture : chaque point représente une ville sur un mois complet. "
        "Taux de retard = somme des trains en retard / somme des trains prévus. "
        "La droite rouge montre la tendance linéaire. Une corrélation n'est pas une cause."
    )
    fig, ax = nouvelle_figure("Pluie et retards des TGV : quel lien ?", sous_titre, note)

    ax.scatter(
        donnees["precip_cumul_mm"],
        donnees["taux_retard"],
        alpha=0.25,
        s=18,
        color=COULEURS["bleu"],
        edgecolors="none",
        label="Ville / mois",
    )

    if len(donnees) >= 3:
        pente, ordonnee = np.polyfit(donnees["precip_cumul_mm"], donnees["taux_retard"], 1)
        x_droite = np.linspace(donnees["precip_cumul_mm"].min(), donnees["precip_cumul_mm"].max(), 100)
        ax.plot(
            x_droite,
            pente * x_droite + ordonnee,
            color=COULEURS["rouge"],
            linewidth=2,
            label=f"Tendance linéaire (r = {fr(r, 2)})",
        )

    ax.set_xlabel("Précipitations cumulées du mois (mm)", fontsize=11)
    ax.set_ylabel("Taux de retard (%)", fontsize=11)
    ax.legend(frameon=False, fontsize=10, loc="upper right")
    return fig


def main():
    tgv, meteo = lire(REQ_TGV), lire(REQ_METEO)
    donnees, r = calculer(tgv, meteo)
    print(f"Nombre de points (ville, mois) : {len(donnees)} | r = {fr(r, 3)}")
    sauver(tracer(donnees, r), "retards_selon_pluie.png")


if __name__ == "__main__":
    main()
