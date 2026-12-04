"""Graphique 2 (barres empilées) : pourquoi les TGV sont-ils en retard ?

Répartition des causes de retard par année, pondérée par le nombre de trains
arrivés en retard (une petite liaison pèse moins que Paris-Lyon).

    python scripts/graphiques/graphique_causes.py
"""
import numpy as np

from commun import COULEURS, MOIS_FR, SOURCES_SNCF, fr, lire, nouvelle_figure, sauver

CAUSES = [("prct_cause_externe", "Causes externes", "#1D4ED8"),
          ("prct_cause_infra", "Infrastructure", "#F59E0B"),
          ("prct_cause_gestion_trafic", "Gestion du trafic", "#10B981"),
          ("prct_cause_materiel_roulant", "Matériel roulant", "#8B5CF6"),
          ("prct_cause_gestion_gare", "Gestion en gare", "#EC4899"),
          ("prct_cause_prise_en_charge_voyageurs", "Prise en charge des voyageurs", "#6B7280")]
COLS = [c for c, _, _ in CAUSES]

REQ = """SELECT YEAR(mois) AS annee, MONTH(mois) AS mois_num, nb_train_retard_arrivee,
             prct_cause_externe, prct_cause_infra, prct_cause_gestion_trafic,
             prct_cause_materiel_roulant, prct_cause_gestion_gare,
             prct_cause_prise_en_charge_voyageurs
         FROM tgv
         WHERE nb_train_retard_arrivee > 0"""


def calculer(df):
    poids = df["nb_train_retard_arrivee"].astype(float)
    pond = df[COLS].astype(float).mul(poids, axis=0)
    pond["annee"], pond["poids"] = df["annee"], poids
    somme = pond.groupby("annee").sum()
    par_annee = somme[COLS].div(somme["poids"], axis=0)
    par_annee = par_annee.div(par_annee.sum(axis=1), axis=0) * 100   # chaque année = 100 %
    total = pond[COLS].sum() / pond["poids"].sum()
    total = total / total.sum() * 100
    return par_annee, total


def tracer(par_annee, total, annee_max, mois_max):
    noms = {c: n for c, n, _ in CAUSES}
    principale = total.idxmax()
    sous_titre = (f"Sur l'ensemble de la période, la première cause est « {noms[principale].lower()} » "
                  f"({fr(total[principale], 0)} % des retards), devant "
                  f"« {noms[total.drop(principale).idxmax()].lower()} » "
                  f"({fr(total.drop(principale).max(), 0)} %).")
    note = ("Lecture : chaque barre représente 100 % des retards de l'année, répartis selon la cause déclarée. "
            "Répartition pondérée par le nombre de trains arrivés en retard. "
            + (f"Dernière année incomplète : janvier à {MOIS_FR[mois_max - 1]}." if mois_max < 12 else ""))
    fig, ax = nouvelle_figure("Pourquoi les TGV sont-ils en retard ?", sous_titre, note, SOURCES_SNCF)
    fig.subplots_adjust(right=0.74)

    annees = list(par_annee.index)
    base = np.zeros(len(annees))
    for col, nom, couleur in CAUSES:
        valeurs = par_annee[col].values
        ax.bar(range(len(annees)), valeurs, bottom=base, color=couleur, label=nom, width=0.7)
        for i, v in enumerate(valeurs):
            if v >= 6:
                ax.text(i, base[i] + v / 2, fr(v, 0), ha="center", va="center",
                        fontsize=10, color="white", fontweight="bold")
        base += valeurs
    etiq = [str(a) if (a != annee_max or mois_max == 12) else f"{a}*" for a in annees]
    ax.set_xticks(range(len(annees)))
    ax.set_xticklabels(etiq, fontsize=11)
    ax.set_ylim(0, 100)
    ax.set_ylabel("Part des retards (%)", fontsize=11)
    ax.legend(loc="upper left", bbox_to_anchor=(1.02, 1.0), frameon=False, fontsize=11,
              title="Cause du retard", title_fontsize=11)
    if mois_max < 12:
        ax.text(1.02, 0.02, f"* janvier à {MOIS_FR[mois_max - 1]} seulement", transform=ax.transAxes,
                fontsize=9.5, color=COULEURS["gris"], va="bottom")
    return fig


def main():
    df = lire(REQ)
    par_annee, total = calculer(df)
    annee_max = int(df["annee"].max())
    mois_max = int(df[df["annee"] == annee_max]["mois_num"].max())
    print("Part de chaque cause sur toute la période (%) :")
    print(total.round(1).rename(lambda c: c.replace("prct_cause_", "")).to_string())
    print("Années :", list(par_annee.index), "| dernière année jusqu'au mois", mois_max)
    sauver(tracer(par_annee, total, annee_max, mois_max), "causes_retards.png")


if __name__ == "__main__":
    main()