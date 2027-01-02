# Rapport qualité des données — SAE S3 (TGV & Météo)

Contrôles exécutés avec les scripts du dossier `scripts/qualite/` sur les jeux nettoyés présents dans `data/clean/`.

## 1. Sources externes utilisées

- **SNCF Open Data** : régularité mensuelle des TGV (`data/raw/tgv_complet.csv`).
- **Open-Meteo** : données météorologiques historiques journalières agrégées par ville et par mois (`data/clean/meteo_jour.csv`, `data/clean/meteo_mois.csv`).

## 2. Synthèse avant / après nettoyage

| Jeu de données | Lignes fichier brut | Lignes exploitables (nettoyées) | Doublons | Aberrants |
|---|---:|---:|---:|---:|
| `tgv_complet.csv` → `tgv_clean.csv` | 15 424* | 12 907 | 0 | 0 erreur (1 alerte : 2 lignes où `retards >30` dépasse `retards >15`) |
| `meteo_jour.csv` | — | 150 165 | 0 | 0 |
| `meteo_mois.csv` | — | 4 935 | 0 | 0 |

\* `tgv_complet.csv` et `tgv_clean.csv` contiennent 15 425 lignes texte (en-tête + commentaires multilignes CSV), soit **12 907 enregistrements TGV** après lecture pandas.

## 3. Contrôle des gares (`scripts/qualite/controles_gares.py`)

- Gares sans correspondance dans `gares.py` : `[]`
- Gares de `gares.py` absentes du dataset : `[]`
- Villes distinctes couvertes : **47 / 47**
- Lignes TGV rattachables à une ville météo de départ : **12 132 / 12 907** (775 lignes correspondent à des gares étrangères sans `ville_depart`, exclues des analyses météo).

## 4. Contrôle météo (`scripts/qualite/controles_meteo.py`)

### Exhaustivité
- Villes présentes : **47 / 47**
- Mois attendus par ville : **105** (de `2018-01-01` à `2026-09-01`)
- Mois incomplets (`mois_complet = 0`) : **0**
- Valeurs manquantes (`NaN`) : **aucune**

### Cohérence
- Doublons `(ville, date)` dans `meteo_jour` : **0**
- Violations `tmin <= tmoy <= tmax` : **0**
- Violations `rafales >= vent moyen` : **0**
- Violations `pluie <= précipitations` : **0**
- Valeurs hors plages physiques : **0**
- `nb_jours_mesures` ou compteurs d'événements > jours du mois : **0**

### Jointure TGV ↔ Météo
- Lignes TGV sans `ville_depart` (gares étrangères) : **775**
- Lignes TGV avec `ville_depart` : **12 132**
- Lignes TGV sans ligne météo correspondante `(ville, mois)` : **0 / 12 132** (**100,0 %** de jointure réussie).

## 5. Contrôle TGV (`scripts/qualite/controles_tgv.py`)

### Exhaustivité
- Colonnes clés sans aucune valeur manquante : `date`, `service`, `gare_depart`, `gare_arrivee`, `nb_train_prevu`, `nb_annulation`, `nb_train_retard_arrivee`.
- Période complète : **2018-01 à 2026-09** (105 mois, aucun mois manquant).

Taux de valeurs manquantes (colonnes avec au moins un `NULL`) :

| Colonne | % manquant |
|---|---:|
| `commentaires_retard_arrivee` | 94,6 % |
| `ville_depart` | 6,0 % |
| `nb_train_retard_sup_30` | 2,8 % |
| `prct_cause_*` (6 causes) | 2,1 % |
| `duree_moyenne` | 0,6 % |
| `retard_moyen_tous_trains_depart` | 0,1 % |
| `retard_moyen_tous_trains_arrivee` | 0,1 % |
| `retard_moyen_trains_retard_sup15` | 0,1 % |

### Cohérence
- Doublons : **0**
- Compteurs négatifs : **0**
- `nb_train_retard_arrivee <= nb_train_prevu` et `nb_annulation <= nb_train_prevu` (hors `prevu_nul = 1`) : **OK**
- `retards >60 <= retards >30` : **OK**
- `retards >30 <= retards >15` : **ALERTE (2 lignes)** (raison pour laquelle `nb_train_retard_sup_30` est exclu des analyses).
- Somme des causes proche de 100 % (99,5 à 100,5) : **OK**
- Bilan global : **0 erreur, 1 alerte**.

## 6. Exactitude

- **TGV (`scripts/qualite/exactitude_tgv.py`)** :
  - **12 907 / 12 907** lignes retrouvées entre `raw` et `clean`.
  - **0 différence** sur `nb_train_prevu`, `nb_annulation`, `nb_train_retard_arrivee`.
  - Échantillon de 5 lignes généré pour vérification manuelle sur SNCF Open Data.
- **Météo (`docs/echantillon_exactitude_meteo.csv`)** :
  - Échantillon de 5 mois caractéristiques (neige à Besançon 2021-01, canicule à Avignon 2022-07, pluie à Nice 2019-11, rafale à Brest 2023-11, tirage aléatoire à Mâcon 2025-12) préparé pour contrôle croisé avec une source externe.
