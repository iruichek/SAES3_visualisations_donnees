"""Graphique 3 (courbe) : la ponctualité des TGV s'améliore-t-elle ?

Part des TGV arrivés en retard parmi les trains prévus, mois par mois, avec une
moyenne glissante sur 12 mois pour lisser les variations de saison.

    python scripts/graphiques/graphique_evolution.py
"""
import matplotlib.dates as mdates
import pandas as pd

from commun import COULEURS, MOIS_FR, SOURCES_SNCF, fr, lire, nouvelle_figure, sauver

COVID_DEBUT, COVID_FIN = pd.Timestamp("2020-03-01"), pd.Timestamp("2021-06-30")

REQ = """SELECT mois, nb_train_prevu, nb_train_retard_arrivee
         FROM tgv
         WHERE prevu_nul = 0 AND nb_train_retard_arrivee IS NOT NULL"""


def calculer(df):
    df = df.copy()
    df["mois"] = pd.to_datetime(df["mois"])
    m = df.groupby("mois")[["nb_train_prevu", "nb_train_retard_arrivee"]].sum()
    m["taux"] = m["nb_train_retard_arrivee"] / m["nb_train_prevu"] * 100
    m["lisse"] = m["taux"].rolling(12, min_periods=12).mean()
    return m


def tracer(m):
    def taux(bloc):
        return bloc["nb_train_retard_arrivee"].sum() / bloc["nb_train_prevu"].sum() * 100

    moyenne, premiers, derniers = taux(m), taux(m.iloc[:12]), taux(m.iloc[-12:])
    ecart = derniers - premiers
    if ecart > 1:
        verdict = "pas d'amélioration"
    elif ecart < -1:
        verdict = "une amélioration"
    else:
        verdict = "un taux stable"
    sous_titre = (f"En moyenne, {fr(moyenne, 0)} % des TGV arrivent en retard. Sur les 12 premiers mois : "
                  f"{fr(premiers, 0)} %, sur les 12 derniers : {fr(derniers, 0)} %, donc {verdict}.")
    note = ("Lecture : chaque point est la part des trains prévus arrivés en retard ce mois-là, toutes liaisons "
            "confondues. La ligne épaisse est la moyenne glissante sur 12 mois. La période grisée correspond "
            "à mars 2020 - juin 2021 (Covid-19), où le trafic a fortement changé.")
    fig, ax = nouvelle_figure("La ponctualité des TGV s'améliore-t-elle ?", sous_titre, note, SOURCES_SNCF)

    ax.axvspan(COVID_DEBUT, COVID_FIN, color=COULEURS["grille"], alpha=0.8, zorder=0)
    ax.text(COVID_DEBUT + (COVID_FIN - COVID_DEBUT) / 2, 0.96, "Covid-19", ha="center", va="top",
            transform=ax.get_xaxis_transform(), fontsize=11, color=COULEURS["gris"])
    ax.plot(m.index, m["taux"], color=COULEURS["bleu_clair"], linewidth=1.4, label="Chaque mois")
    ax.plot(m.index, m["lisse"], color=COULEURS["bleu"], linewidth=3.2, label="Moyenne sur 12 mois")

    pire = m["taux"].idxmax()
    ax.annotate(f"Pire mois : {MOIS_FR[pire.month - 1]} {pire.year}\n({fr(m.loc[pire, 'taux'], 0)} % en retard)",
                (pire, m.loc[pire, "taux"]), xytext=(25, -5), textcoords="offset points",
                fontsize=10.5, color=COULEURS["texte"], va="top",
                arrowprops={"arrowstyle": "-", "color": COULEURS["gris"]})
    ax.set_ylim(0, max(m["taux"].max() * 1.15, 1))
    ax.set_ylabel("Trains arrivés en retard (%)", fontsize=11)
    ax.set_xlim(m.index.min() - pd.Timedelta(days=20), m.index.max() + pd.Timedelta(days=20))
    ax.xaxis.set_major_locator(mdates.YearLocator())
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
    ax.legend(loc="lower right", frameon=False, fontsize=11)
    return fig


def main():
    m = calculer(lire(REQ))
    print("Mois :", len(m), "| de", m.index.min().date(), "à", m.index.max().date())
    print(m["taux"].describe().round(2).to_string())
    sauver(tracer(m), "evolution_retards.png")


if __name__ == "__main__":
    main()