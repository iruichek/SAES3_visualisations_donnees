# NuageSurLesRails — TGV & Météo (SAE S3, Groupe 7)

Plateforme web d'analyse croisée entre la régularité mensuelle des **TGV** (SNCF Open Data) et les relevés météorologiques historiques (Open-Meteo) par **ville** française (2018-01 à 2026-09).

## Sommaire

- [Lancement rapide du front (sans API)](#lancement-rapide-du-front-sans-api)
- [Comptes de test](#comptes-de-test)
- [Base de données MySQL](#base-de-données-mysql)
- [API Express et Swagger](#api-express-et-swagger)
- [Tests](#tests)
- [Graphiques de la page d'accueil](#graphiques-de-la-page-daccueil)
- [Structure par lot](#structure-par-lot)

## Lancement rapide du front (sans API)

Le front fonctionne en mode local par défaut (données dans `front/src/data/analyse-descriptive.json`, authentification locale avec `bcryptjs` et `localStorage`).

```bash
cd front
npm ci
npm run dev
```

Ouvrir l'URL affichée par Vite (par défaut `http://localhost:5173`).

Pour compiler la version de production :

```bash
cd front
npm run build
```

> **Astuce** : les modifications de l'accueil sont stockées dans le `localStorage` sous la clé `nuage-sur-les-rails:home`. Vider cette clé pour revoir le contenu par défaut.

## Comptes de test

Mêmes identifiants côté front (`front/src/data/comptes-demo.json`) et côté base MySQL (`sql/02_comptes_test.sql`, hash bcrypt coût 10, jamais de mot de passe en clair dans le dépôt).

| Login | Rôle | Mot de passe |
|---|---|---|
| `admin` | `admin` | à récupérer auprès de l'équipe (hash dans `comptes-demo.json` / `02_comptes_test.sql`) |
| `user1` | `user` | à récupérer auprès de l'équipe (hash dans `comptes-demo.json` / `02_comptes_test.sql`) |
| `user2` | `user` | à récupérer auprès de l'équipe (hash dans `comptes-demo.json` / `02_comptes_test.sql`) |

Il est également possible de créer un compte `user` depuis la page `/login` (onglet inscription) ou via `POST /api/auth/register`.

## Base de données MySQL

1. Créer le schéma, la vue `v_tgv_meteo` et le contenu initial d'accueil :

   ```bash
   mysql -u root -p < sql/create.sql
   ```

2. Insérer les comptes de test (script rejouable sans doublon) :

   ```bash
   mysql -u root -p < sql/02_comptes_test.sql
   ```

3. Importer les données nettoyées (CSV) dans MySQL :

   Configurer le fichier `.env` à la racine (voir `api/.env.example`), puis lancer :

   ```bash
   python3 scripts/import_bdd.py
   ```

## API Express et Swagger

1. Copier le fichier d'exemple et renseigner les accès MySQL :

   ```bash
   cp api/.env.example api/.env
   ```

2. Installer les dépendances et démarrer l'API :

   ```bash
   cd api
   npm ci
   npm start
   ```

3. Ouvrir la documentation interactive Swagger UI :

   ```
   http://localhost:3000/api-docs
   ```

Les routes protégées attendent le paramètre de requête `?session=...` (obtenu via `POST /api/auth/login`). Le contrat détaillé est dans [`docs/contrat-api.md`](docs/contrat-api.md).

## Tests

Depuis le dossier `api/` :

```bash
cd api
npm test
```

Avec une base MySQL accessible et chargée (`sae_tgv_meteo`), tous les tests unitaires et d'intégration s'exécutent. Sans base accessible, les tests nécessitant MySQL sont ignorés proprement (`skip`).

## Graphiques de la page d'accueil

Source unique de vérité : `api/public/graphiques/` (servie publiquement par l'API sur `/graphiques/<nom>.png`). Une copie est conservée dans `front/public/graphiques/` pour le mode local du front.

Les 3 graphiques sont de 3 types distincts :

- `causes_retards.png` : barres empilées
- `evolution_retards.png` : courbe
- `retards_selon_pluie.png` : nuage de points avec droite de tendance

Pour les régénérer depuis MySQL :

```bash
python3 scripts/graphiques/generer_tous.py
```

Le script écrit dans `api/public/graphiques/` et copie automatiquement les images dans `front/public/graphiques/`.

## Structure par lot

- **Lot 1 — Collecte, nettoyage, qualité et page Météo/retards** : `scripts/collecte/`, `scripts/nettoyage/`, `scripts/qualite/`, `docs/rapport-qualite.md`, `front/src/views/MeteoRetards.vue`.
- **Lot 2 — Base de données et graphiques d'accueil** : `sql/create.sql`, `sql/02_comptes_test.sql`, `scripts/import_bdd.py`, `scripts/graphiques/`, `MCD_SAE_S3.png`.
- **Lot 3 — API Auth / Admin / Accueil, Swagger, images statiques et README** : `api/routes/auth.routes.js`, `api/routes/admin.routes.js`, `api/routes/accueil.routes.js`, `api/config/swagger.js`, `api/openapi/`, `api/app.js`.
- **Lot 4 — API d'analyses sur MySQL** : `api/routes/referentiels.routes.js`, `api/routes/analyses.routes.js`, `api/services/requetes.js`, `api/openapi/swagger-analyses.yaml`.
- **Lot 5 — Front Vue.js, droits dans les services et textes TGV** : `front/src/services/droits.js`, `front/src/views/`, `front/src/components/`.

## Limite de la phase S3

En S3, `verifierSession` côté API contrôle uniquement la présence du paramètre `session`. Le contrôle strict du rôle `admin` côté API et la validation des jetons dans l'en-tête `Authorization` relèvent du S4.
