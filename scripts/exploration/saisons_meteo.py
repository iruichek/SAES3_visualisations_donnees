"""Exploration : la météo d'une saison explique-t-elle les retards de la même saison ?

Idée : comparer les étés entre eux (jamais un été avec un hiver) pour écarter l'effet
des saisons, puis voir si les étés les plus chauds ont plus de retards. Même chose
pour les hivers (froid, gel, neige).

Définitions : été = juin, juillet, août de l'année N. Hiver N = décembre N-1 + janvier
et février N. Une saison n'est gardée que si ses 3 mois sont présents.

Deux lectures sont affichées :
  - « avec effets d'année » : on compare des étés d'années différentes. Une grève ou le
    Covid pèsent alors sur le résultat, et il n'y a que 8 ou 9 étés au total.
  - « effets d'année retirés » : dans une même saison, on compare les villes entre elles
    (celles plus chaudes que d'habitude contre celles moins chaudes). C'est plus fiable.

    python scripts/exploration/saisons_meteo.py
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.append(str(Path(__file__).resolve().parents[1] / "graphiques"))
from commun import lire  # connexion à MySQL (même .env que l'import)

COVID_DEBUT, COVID_FIN = pd.Timestamp("2020-03-01"), pd.Timestamp("2021-06-30")
SAISONS = {
    "ÉTÉ": {"mois": (6, 7, 8), "variables": ["temp_moy_c", "nb_jours_canicule"]},
    "HIVER": {"mois": (12, 1, 2), "variables": ["temp_moy_c", "nb_jours_gel", "nb_jours_neige"]},
}
LIBELLES = {"temp_moy_c": "température moyenne (°C)", "nb_jours_canicule": "jours de canicule",
            "nb_jours_gel": "jours de gel", "nb_jours_neige": "jours de neige"}

REQ_TGV = """SELECT mois, gare_depart, gare_arrivee, ville_depart, taux_retard
             FROM v_tgv_meteo
             WHERE ville_depart IS NOT NULL AND prevu_nul = 0
               AND mois_complet = 1 AND taux_retard IS NOT NULL"""
REQ_METEO = """SELECT v.nom AS ville, m.mois, m.temp_moy_c, m.nb_jours_canicule,
                      m.nb_jours_gel, m.nb_jours_neige
               FROM meteo_mensuelle m JOIN ville v ON v.id = m.ville_id
               WHERE m.mois_complet = 1"""
REQ_NATIONAL = """SELECT mois, SUM(nb_train_retard_arrivee) AS retards, SUM(nb_train_prevu) AS prevus
                  FROM v_tgv_meteo
                  WHERE ville_depart IS NOT NULL AND prevu_nul = 0
                    AND nb_train_retard_arrivee IS NOT NULL
                  GROUP BY mois"""


def annee_saison(mois, saison):
    """Année de la saison : décembre compte pour l'hiver de l'année suivante."""
    if saison == "HIVER":
        return mois.dt.year + np.where(mois.dt.month == 12, 1, 0)
    return mois.dt.year


def chevauche_covid(annee, saison):
    debut, fin = ((pd.Timestamp(annee, 6, 1), pd.Timestamp(annee, 8, 31)) if saison == "ÉTÉ"
                  else (pd.Timestamp(annee - 1, 12, 1), pd.Timestamp(annee, 2, 28)))
    return debut <= COVID_FIN and fin >= COVID_DEBUT


def table_annuelle(meteo, national, saison):
    """Une ligne par saison : température, jours extrêmes et % de TGV en retard (France)."""
    cfg = SAISONS[saison]
    me = meteo[meteo["mois"].dt.month.isin(cfg["mois"])].copy()
    me["annee"] = annee_saison(me["mois"], saison)
    nat = national[national["mois"].dt.month.isin(cfg["mois"])].copy()
    nat["annee"] = annee_saison(nat["mois"], saison)

    nb_mois = nat.groupby("annee")["mois"].nunique()
    somme = nat.groupby("annee")[["retards", "prevus"]].sum()
    out = me.groupby("annee")[cfg["variables"]].mean()
    out["% de TGV en retard"] = somme["retards"] / somme["prevus"] * 100
    out = out[nb_mois.reindex(out.index) == 3]          # saisons complètes uniquement
    out["Covid"] = ["oui" if chevauche_covid(a, saison) else "" for a in out.index]
    out = out.rename(columns=LIBELLES).sort_values(LIBELLES["temp_moy_c"], ascending=False)
    return out.round(2)


def preparer(tgv, meteo, saison):
    """Une ligne par (ville, saison) : taux de retard relatif et météo de la saison."""
    cfg = SAISONS[saison]
    t = tgv[tgv["mois"].dt.month.isin(cfg["mois"])].copy()
    me = meteo[meteo["mois"].dt.month.isin(cfg["mois"])].copy()
    t["annee"], me["annee"] = annee_saison(t["mois"], saison), annee_saison(me["mois"], saison)

    # Écart au taux habituel de la liaison, mesuré sur la même saison des autres années
    liaison = ["gare_depart", "gare_arrivee"]
    t["taux_rel"] = t["taux_retard"] - t.groupby(liaison)["taux_retard"].transform("mean")
    a = t.groupby(["ville_depart", "annee"]).agg(taux_rel=("taux_rel", "mean"),
                                                 nb_mois=("mois", "nunique")).reset_index()
    a = a.rename(columns={"ville_depart": "ville"})
    b = me.groupby(["ville", "annee"])[cfg["variables"]].mean().reset_index()
    b["nb_mois_m"] = me.groupby(["ville", "annee"])["mois"].nunique().values
    d = a.merge(b, on=["ville", "annee"])
    d = d[(d["nb_mois"] == 3) & (d["nb_mois_m"] == 3)].copy()

    # Météo « anormale » : écart à la moyenne de la ville pour cette saison
    for v in cfg["variables"]:
        d[v + "_ecart"] = d[v] - d.groupby("ville")[v].transform("mean")
    # Lecture « effets d'année retirés » : on retire aussi la moyenne de toutes les villes
    d["taux_loc"] = d["taux_rel"] - d.groupby("annee")["taux_rel"].transform("mean")
    for v in cfg["variables"]:
        d[v + "_loc"] = d[v + "_ecart"] - d.groupby("annee")[v + "_ecart"].transform("mean")
    d["covid"] = [chevauche_covid(a, saison) for a in d["annee"]]
    return d


def comparer(x, y, part=0.25):
    """Corrélation (rangs) et écart de retard entre le quart le plus 'fort' et le plus 'faible'."""
    d = pd.DataFrame({"x": x, "y": y}).dropna()
    if len(d) < 40:
        return "n/a"
    rho = d["x"].corr(d["y"], method="spearman")
    bas = d.loc[d["x"] <= d["x"].quantile(part), "y"]
    haut = d.loc[d["x"] >= d["x"].quantile(1 - part), "y"]
    diff = haut.mean() - bas.mean()
    t = diff / np.sqrt(haut.var() / len(haut) + bas.var() / len(bas))
    return f"{diff * 100:+.2f} pt (t={t:+.1f}) ; rho={rho:+.2f}"


def main():
    tgv, meteo, national = lire(REQ_TGV), lire(REQ_METEO), lire(REQ_NATIONAL)
    for df in (tgv, meteo, national):
        df["mois"] = pd.to_datetime(df["mois"])

    for saison, cfg in SAISONS.items():
        print("\n" + "=" * 78)
        print(saison + " : une ligne par saison, toutes villes confondues")
        print("=" * 78)
        print(table_annuelle(meteo, national, saison).to_string())

        d = preparer(tgv, meteo, saison)
        for nom, masque in (("toutes les années", pd.Series(True, index=d.index)),
                            ("sans les saisons touchées par le Covid", ~d["covid"])):
            sous = d[masque]
            print(f"\n--- {saison}, {nom} : {len(sous)} couples (ville, saison) ---")
            lignes = {}
            for v in cfg["variables"]:
                lignes[LIBELLES[v]] = {
                    "avec effets d'année": comparer(sous[v + "_ecart"], sous["taux_rel"]),
                    "effets d'année retirés": comparer(sous[v + "_loc"], sous["taux_loc"])}
            print(pd.DataFrame(lignes).T.to_string())
    print("\nLecture : 'pt' = point de pourcentage de retard en plus pour le quart le plus chaud (ou le plus")
    print("froid, gelé, neigeux) par rapport au quart le moins marqué. |t| > 2 : probablement pas du hasard.")
    print("rho = corrélation de rang, entre -1 et +1 (0 = aucun lien).")


if __name__ == "__main__":
    main()