"""Graphique 1 (barres) : la pluie fait-elle vraiment des retards ?

Méthode : on compare le taux de retard des mois bien plus pluvieux que d'habitude
à celui des mois bien plus secs, pour une même ville et un même mois de l'année.
On retire d'abord l'effet de la liaison (Paris-Lyon n'est pas Lyon-Rennes) puis
l'effet national du mois (grève, Covid...), pour ne garder que l'écart lié au lieu.

    python scripts/graphiques/graphique_pluie.py
"""
import numpy as np
import pandas as pd

from commun import COULEURS, fr, lire, nouvelle_figure, sauver

REQ_TGV = """SELECT mois, gare_depart, gare_arrivee, ville_depart, taux_retard
             FROM v_tgv_meteo
             WHERE ville_depart IS NOT NULL AND prevu_nul = 0
               AND mois_complet = 1 AND taux_retard IS NOT NULL"""
REQ_METEO = """SELECT v.nom AS ville, m.mois, m.precip_cumul_mm
               FROM meteo_mensuelle m JOIN ville v ON v.id = m.ville_id
               WHERE m.mois_complet = 1 AND m.precip_cumul_mm IS NOT NULL"""


def calculer(tgv, meteo, part=0.10):
    tgv, meteo = tgv.copy(), meteo.copy()
    tgv["mois"] = pd.to_datetime(tgv["mois"])
    meteo["mois"] = pd.to_datetime(meteo["mois"])

    # Taux de retard « relatif » : écart au taux habituel de la liaison,
    # puis écart à la moyenne nationale du mois.
    liaison = ["gare_depart", "gare_arrivee"]
    tgv["taux_rel"] = tgv["taux_retard"] - tgv.groupby(liaison)["taux_retard"].transform("mean")
    tgv["taux_rel"] -= tgv.groupby("mois")["taux_rel"].transform("mean")
    par_ville = (tgv.groupby(["ville_depart", "mois"], as_index=False)["taux_rel"].mean()
                 .rename(columns={"ville_depart": "ville"}))

    # Pluie « anormale » : écart à la normale de la même ville, du même mois de l'année
    meteo["mois_num"] = meteo["mois"].dt.month
    normale = meteo.groupby(["ville", "mois_num"])["precip_cumul_mm"].transform("mean")
    meteo["ecart_pluie"] = meteo["precip_cumul_mm"] - normale

    d = par_ville.merge(meteo[["ville", "mois", "ecart_pluie"]],
                        on=["ville", "mois"], how="inner")
    bas, haut = d["ecart_pluie"].quantile(part), d["ecart_pluie"].quantile(1 - part)
    d["groupe"] = np.where(d["ecart_pluie"] <= bas, "sec",
                           np.where(d["ecart_pluie"] >= haut, "pluie", "normal"))
    res = d.groupby("groupe")["taux_rel"].agg(["mean", "std", "count"])
    res["ic"] = 1.96 * res["std"] / np.sqrt(res["count"])   # intervalle de confiance à 95 %
    res = res.reindex(["sec", "normal", "pluie"])
    res[["mean", "ic"]] *= 100                                # en points de pourcentage
    return res, bas, haut


def tracer(res, part=0.10):
    ecart = res.loc["pluie", "mean"] - res.loc["sec", "mean"]
    distincts = (res.loc["pluie", "mean"] - res.loc["pluie", "ic"]
                 > res.loc["sec", "mean"] + res.loc["sec", "ic"])
    unite = "point" if ecart < 2 else "points"
    if ecart > 0.3 and distincts:
        qualif = "un écart modeste, mais visible dans les données" if ecart < 2 else "un écart net"
        sous_titre = (f"Les mois bien plus pluvieux que d'habitude ont environ {fr(ecart)} {unite} "
                      f"de retard en plus que les mois bien plus secs : {qualif}.")
    elif ecart > 0.3:
        sous_titre = (f"Les mois bien plus pluvieux ont {fr(ecart)} {unite} de retard en plus, "
                      "mais l'écart est trop incertain pour être sûr qu'il ne vient pas du hasard.")
    else:
        sous_titre = ("Les mois très pluvieux et les mois très secs ont un taux de retard "
                      "presque identique : la pluie n'explique pas les retards.")
    note = ("Lecture : un point = un train en retard de plus sur 100. Barres = écart au taux de retard "
            "habituel de la liaison, à ville et mois de l'année identiques ; traits = intervalle de "
            "confiance à 95 % (probablement un peu trop étroit, car des villes voisines partagent la même "
            "météo). Une corrélation n'est pas une preuve de cause.")
    fig, ax = nouvelle_figure("La pluie fait-elle vraiment des retards ?", sous_titre, note)

    etiquettes = [f"Mois bien plus secs\nque d'habitude\n({int(part * 100)} % des mois)",
                  f"Mois dans la normale\n({int(100 - 2 * part * 100)} % des mois)",
                  f"Mois bien plus pluvieux\nque d'habitude\n({int(part * 100)} % des mois)"]
    couleurs = [COULEURS["bleu_clair"], COULEURS["neutre"], COULEURS["bleu"]]
    x = np.arange(3)
    ax.bar(x, res["mean"], width=0.55, color=couleurs, yerr=res["ic"],
           error_kw={"ecolor": COULEURS["texte"], "capsize": 6, "elinewidth": 1.4})
    ax.axhline(0, color=COULEURS["texte"], linewidth=1)

    # Marges de l'axe, avec une zone en haut pour afficher les valeurs
    bas = min(0, (res["mean"] - res["ic"]).min())
    haut = max(0, (res["mean"] + res["ic"]).max())
    marge = (haut - bas) * 0.12
    ax.set_ylim(bas - marge, haut + 3.2 * marge)
    for xi, m in zip(x, res["mean"]):
        ax.text(xi, haut + 2.0 * marge, fr(m, 1, signe=True) + " pt", ha="center", va="center",
                fontsize=14, fontweight="bold", color=COULEURS["texte"])
    ax.set_xticks(x)
    ax.set_xticklabels(etiquettes, fontsize=11)
    ax.set_ylabel("Écart au taux de retard habituel (points de %)", fontsize=11)
    return fig


def main():
    tgv, meteo = lire(REQ_TGV), lire(REQ_METEO)
    res, bas, haut = calculer(tgv, meteo)
    print("Seuils de pluie (écart à la normale, mm) : mois secs <=", fr(bas), "| mois pluvieux >=", fr(haut))
    print(res.round(3).to_string())
    print("Écart pluvieux - secs (points) :", fr(res.loc["pluie", "mean"] - res.loc["sec", "mean"], 2))
    sauver(tracer(res), "retards_selon_pluie.png")


if __name__ == "__main__":
    main()