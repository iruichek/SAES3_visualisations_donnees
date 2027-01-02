# Rapport SAE S3 — NuageSurLesRails (TGV & Météo)

## 1. Sources et collecte (Lot 1)

Le projet croise deux sources de données ouvertes couvrant **47 villes françaises** sur **105 mois** (janvier 2018 à septembre 2026) :

- **SNCF Open Data** (`data/raw/tgv_complet.csv`) : régularité mensuelle des liaisons TGV (`NATIONAL` et `INTERNATIONAL`).
- **Open-Meteo** (`data/clean/meteo_jour.csv`, `data/clean/meteo_mois.csv`) : historiques météo journaliers agrégés par ville et par mois (`precip_cumul_mm`, `pluie_cumul_mm`, `temp_moy_c`, `rafale_max_kmh`, jours de gel, canicule, forte pluie, vent fort, neige).

## 2. Nettoyage et qualité des données (Lot 1)

Le nettoyage est assuré par `scripts/nettoyage/nettoyage_tgv.py` et `scripts/nettoyage/nettoyage_meteo.py`. Les résultats complets des contrôles (exhaustivité, cohérence, exactitude) sont détaillés dans [`docs/rapport-qualite.md`](rapport-qualite.md) :

- **12 907** lignes TGV nettoyées (0 doublon, 0 valeur négative).
- **12 132 / 12 907** lignes TGV rattachées à une ville météo de départ (taux de jointure **100 %**, les 775 restantes étant des gares étrangères).
- **1 alerte connue** : 2 lignes où `nb_train_retard_sup_30 > nb_train_retard_sup_15`, ce qui justifie l'exclusion de ce champ des routes d'analyse.

## 3. Modèle de base de données et graphiques d'accueil (Lot 2)

Le schéma MySQL (`sql/create.sql`, illustré par `MCD_SAE_S3.png`) contient les tables :

- `ville` (47 villes avec coordonnées GPS)
- `gare` (reliée à `ville`, `ville_id` nullable pour l'étranger)
- `tgv` (contraintes `CHECK` sur compteurs et pourcentages)
- `meteo_mensuelle` (agrégation mensuelle par ville)
- `utilisateur` (`id`, `login`, `mot_de_passe_hash`, `role`, `date_creation`)
- `texte_accueil` et `image_carrousel` (contenu éditable par l'administrateur)
- vue `v_tgv_meteo` (jointure TGV + météo départ/arrivée + `taux_retard`)

Les comptes de test (`admin`, `user1`, `user2`) sont chargés par `sql/02_comptes_test.sql` (hash bcrypt, script rejouable).

Les 3 graphiques de la page d'accueil sont de 3 types différents :
1. **Barres empilées** : `causes_retards.png`
2. **Courbe** : `evolution_retards.png`
3. **Nuage de points + droite de tendance** : `retards_selon_pluie.png` (r ≈ 0,01 sur 4 917 couples ville/mois complets)

## 4. API Express, contrat et Swagger (Lots 3 et 4)

Architecture simple `routes/ -> controllers/ -> services/` avec un pool MySQL unique (`api/config/db.js`), des requêtes préparées (`?`) et un format d'erreur uniforme `{ erreur: { code, message } }`.

- **Routes publiques** : `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/accueil`, `/graphiques/*`, `/api-docs`.
- **Routes protégées (`?session=...`)** :
  - Administration : `GET /api/admin/utilisateurs`, `DELETE /api/admin/utilisateurs/:id`
  - Édition d'accueil : `PUT /api/accueil/texte`, `PUT /api/accueil/carrousel/:id`
  - Référentiels : `GET /api/villes`, `GET /api/sources`
  - Analyses : `GET /api/sources/:source/enregistrements`, `GET /api/sources/:source/statistiques`, `GET /api/villes/:ville/evolution`, `GET /api/analyses/correlation`

La documentation complète est dans [`docs/contrat-api.md`](contrat-api.md) et dans Swagger UI (`/api-docs`, fichiers `api/openapi/swagger-*.yaml`).

## 5. Front Vue.js et authentification locale (Lots 1 et 5)

Le front fonctionne en autonomie (mode local) et peut également appeler l'API (`VITE_ANALYSE_MODE=api`).

- **Contrôle des droits** : `front/src/services/droits.js` (`exigerSession`, `exigerRole`) est appelé au début de chaque fonction de service protégée.
- **Pages publiques** : `Accueil.vue` (`/`), `Authentification.vue` (`/login`).
- **Pages connectées** : `AnalyseDescriptive.vue` (`/analyse-descriptive`), `Evolution.vue` (`/evolution`), `MeteoRetards.vue` (`/meteo-retards`).
- **Pages admin** : `AdminUtilisateurs.vue` (`/admin/utilisateurs`), `AdminAccueil.vue` (`/admin/accueil`).

## 6. Analyses proposées

### Analyse descriptive (`/analyse-descriptive`)
- **Principe** : explorer une variable numérique (table `tgv` ou `meteo_mensuelle`) avec tableau, histogramme et statistiques (effectif, moyenne, médiane, mode, écart-type, min, max).
- **Filtres** : source, champ, ville (facultative), période.
- **Résultat attendu** : visualiser la distribution et détecter les valeurs extrêmes.

### Évolution TGV et météo (`/evolution`)
- **Principe** : courbe temporelle à deux axes comparant le taux de retard mensuel (`somme(retards) / somme(trains prévus)`) à une variable météo pour une ville.
- **Filtres** : ville, variable météo, période.
- **Résultat attendu** : repérer d'éventuelles co-variations saisonnières ou pics ponctuels.

### Météo et retards (`/meteo-retards`)
- **Principe** : nuage de points (un point par ville et par mois) avec droite de régression linéaire et coefficient de corrélation de Pearson `r` (calculés dans `front/src/services/regression.js`).
- **Filtres** : variable météo (8 variables), ville (facultative), saison, année de début, année de fin.
- **Résultat attendu** : évaluer la force linéaire du lien ; sur les précipitations cumulées, le lien observé est très faible (`r ≈ 0,01`).

## 7. Limites

- **Une corrélation n'est pas une cause** : un lien statistique ne prouve pas un lien de causalité.
- **Une seule station météo par ville** : ne reflète pas toujours l'ensemble du trajet parcouru par un TGV.
- **Facteurs externes non modélisés** : pannes matériel, infrastructure, grèves, travaux, gestion du trafic et correspondances expliquent une large part des retards.
- **Phase S3** : côté API, le middleware `verifierSession` vérifie la présence du paramètre `session` ; la vérification serveur stricte du rôle `admin` et des jetons sera ajoutée en S4.
