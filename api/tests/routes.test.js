// Teste les 6 routes avec un vrai serveur Express, branchées sur MySQL.
// Les tests qui lisent la base sont ignorés si MySQL est indisponible.
// Lancer depuis api/ :  node --test
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const referentiels = require('../routes/referentiels.routes');
const analyses = require('../routes/analyses.routes');
const { ErreurHttp, gestionnaireErreurs } = require('../utils/erreurs');
const { testerConnexion, fermerPool } = require('../config/db');

// Mini-app de test. En vrai, c'est le middleware de session du lot 3 qui protège /api.
const app = express();
app.use('/api', (req, res, next) => {
  if (!req.query.session) return next(new ErreurHttp(401, 'NON_AUTHENTIFIE', 'Session manquante.'));
  next();
}, referentiels, analyses);
app.use(gestionnaireErreurs);

let serveur, base, dbOk = false;
test.before(async () => {
  await new Promise((ok) => { serveur = app.listen(0, ok); });
  base = `http://localhost:${serveur.address().port}`;
  try {
    dbOk = await testerConnexion();
  } catch {
    dbOk = false;
  }
});
test.after(async () => {
  serveur.close();
  if (dbOk) await fermerPool();
});

const ignorerSansBase = (t) => {
  if (!dbOk) {
    t.skip('base MySQL indisponible (lancer MySQL, puis charger sql/create.sql et les données)');
    return true;
  }
  return false;
};

const appeler = async (chemin) => {
  const r = await fetch(`${base}${chemin}${chemin.includes('?') ? '&' : '?'}session=abc`);
  return { statut: r.status, corps: await r.json() };
};
const attendreErreur = async (chemin, statut, code) => {
  const { statut: s, corps } = await appeler(chemin);
  assert.strictEqual(s, statut, `${chemin} -> ${s}`);
  assert.strictEqual(corps.erreur.code, code);
  assert.ok(corps.erreur.message.length > 0);
};

test('sans session : 401 NON_AUTHENTIFIE', async () => {
  const r = await fetch(`${base}/api/villes`);
  assert.strictEqual(r.status, 401);
  assert.strictEqual((await r.json()).erreur.code, 'NON_AUTHENTIFIE');
});

test('GET /api/villes', async (t) => {
  if (ignorerSansBase(t)) return;
  const { statut, corps } = await appeler('/api/villes');
  assert.strictEqual(statut, 200);
  assert.strictEqual(corps.total, 47);
  assert.deepStrictEqual(Object.keys(corps.villes[0]), ['nom']);
});

test('GET /api/sources', async (t) => {
  if (ignorerSansBase(t)) return;
  const { statut, corps } = await appeler('/api/sources');
  assert.strictEqual(statut, 200);
  assert.deepStrictEqual(corps.sources.map((s) => s.id), ['tgv', 'meteo_mensuelle']);
  assert.ok(corps.sources[0].champs.includes('taux_retard'));
  assert.deepStrictEqual(corps.sources[0].periode, { debut: '2018-01', fin: '2026-09' });
});

test('GET enregistrements : forme du contrat', async (t) => {
  if (ignorerSansBase(t)) return;
  const { statut, corps } = await appeler('/api/sources/tgv/enregistrements?champ=taux_retard&ville=Lyon&debut=2023-01&fin=2023-12&limite=3');
  assert.strictEqual(statut, 200);
  assert.strictEqual(corps.total, 72);
  assert.strictEqual(corps.pages, 24);
  assert.strictEqual(corps.debut, '2023-01'); // date reprise telle qu'écrite
  assert.strictEqual(corps.enregistrements.length, 3);
  assert.deepStrictEqual(Object.keys(corps.enregistrements[0]), ['ville', 'date', 'valeur', 'contexte']);
});

test('GET enregistrements : page au-delà de la dernière -> liste vide, pas d\'erreur', async (t) => {
  if (ignorerSansBase(t)) return;
  const { statut, corps } = await appeler('/api/sources/tgv/enregistrements?champ=taux_retard&page=2');
  assert.strictEqual(statut, 200);
  assert.deepStrictEqual(corps.enregistrements, []);
});

test('GET statistiques', async (t) => {
  if (ignorerSansBase(t)) return;
  const { statut, corps } = await appeler('/api/sources/tgv/statistiques?champ=taux_retard&ville=Lyon');
  assert.strictEqual(statut, 200);
  assert.strictEqual(corps.statistiques.effectif, 72);
  assert.strictEqual(corps.statistiques.ecart_type, 0.0794);
  assert.strictEqual(corps.debut, null);
});

test('GET evolution : ville dans le chemin (accents encodés)', async (t) => {
  if (ignorerSansBase(t)) return;
  const { statut, corps } = await appeler(`/api/villes/${encodeURIComponent('Saint-Étienne')}/evolution?variable_meteo=temp_moy_c`);
  assert.strictEqual(statut, 200);
  assert.strictEqual(corps.ville, 'Saint-Étienne');
  assert.strictEqual(corps.serie[0].meteo.variable, 'temp_moy_c');
  assert.strictEqual(corps.total, corps.serie.length);
});

test('GET correlation', async (t) => {
  if (ignorerSansBase(t)) return;
  const { statut, corps } = await appeler('/api/analyses/correlation?variable_meteo=nb_jours_vent_fort&saison=hiver&annee_debut=2023&annee_fin=2024');
  assert.strictEqual(statut, 200);
  assert.strictEqual(corps.total, 282);
  assert.strictEqual(corps.saison, 'hiver');
  assert.strictEqual(corps.ville, null);
  assert.deepStrictEqual(Object.keys(corps.points[0]), ['ville', 'mois', 'valeur_meteo', 'taux_retard', 'nb_train_prevu']);
});

test('erreurs 404', async () => {
  await attendreErreur('/api/sources/inconnue/statistiques?champ=x', 404, 'SOURCE_INCONNUE');
});

test('erreurs 404 : ville inconnue dans le chemin', async (t) => {
  if (ignorerSansBase(t)) return;
  await attendreErreur('/api/villes/Lyonn/evolution?variable_meteo=temp_moy_c', 404, 'VILLE_INCONNUE');
});

test('erreurs 400', async () => {
  await attendreErreur('/api/sources/tgv/enregistrements', 400, 'CHAMP_INVALIDE');
  await attendreErreur('/api/sources/tgv/enregistrements?champ=foo', 400, 'CHAMP_INVALIDE');
  await attendreErreur('/api/sources/tgv/statistiques?champ=taux_retard&debut=2024-05&fin=2023-01', 400, 'PERIODE_INVALIDE');
  await attendreErreur('/api/sources/tgv/enregistrements?champ=taux_retard&limite=abc', 400, 'PAGINATION_INVALIDE');
  await attendreErreur('/api/analyses/correlation?variable_meteo=humidite', 400, 'VARIABLE_METEO_INVALIDE');
  await attendreErreur('/api/analyses/correlation?variable_meteo=temp_moy_c&saison=printemp', 400, 'SAISON_INVALIDE');
  await attendreErreur('/api/analyses/correlation?variable_meteo=temp_moy_c&annee_debut=23', 400, 'PERIODE_INVALIDE');
});

test('erreurs 400 : ville en query ou dans le chemin (nécessite la liste des villes en base)', async (t) => {
  if (ignorerSansBase(t)) return;
  await attendreErreur('/api/sources/tgv/enregistrements?champ=taux_retard&ville=Lyonn', 400, 'VILLE_INCONNUE');
  await attendreErreur('/api/villes/Lyon/evolution', 400, 'VARIABLE_METEO_INVALIDE');
});
