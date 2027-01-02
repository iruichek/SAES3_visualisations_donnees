// Teste le VRAI app.js : branchement de la session, des deux routeurs,
// du gestionnaire d'erreurs et de Swagger UI. Les tests de routes.test.js
// montent une mini-app ; celui-ci vérifie le montage de app.js lui-même.
// Lancer depuis api/ :  node --test
const test = require('node:test');
const assert = require('node:assert');
const app = require('../app');
const { testerConnexion, fermerPool } = require('../config/db');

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

const json = async (chemin) => {
  const r = await fetch(`${base}${chemin}`);
  return { statut: r.status, corps: await r.json() };
};

test('app.js : le middleware de session protège bien /api', async () => {
  for (const chemin of ['/api/villes', '/api/sources', '/api/sources/tgv/statistiques?champ=taux_retard']) {
    const { statut, corps } = await json(chemin);
    assert.strictEqual(statut, 401, `${chemin} -> ${statut}`);
    assert.strictEqual(corps.erreur.code, 'NON_AUTHENTIFIE');
  }
});

test('app.js : les deux routeurs répondent avec session', async (t) => {
  if (ignorerSansBase(t)) return;
  const villes = await json('/api/villes?session=abc');
  assert.strictEqual(villes.statut, 200);
  assert.ok(villes.corps.total > 0);

  const stats = await json('/api/sources/tgv/statistiques?champ=taux_retard&ville=Lyon&session=abc');
  assert.strictEqual(stats.statut, 200);
  assert.ok(stats.corps.statistiques.effectif > 0);
});

test("app.js : erreur métier -> le gestionnaire d'erreurs répond au format du contrat", async () => {
  const { statut, corps } = await json('/api/sources/inconnue/statistiques?champ=x&session=abc');
  assert.strictEqual(statut, 404);
  assert.strictEqual(corps.erreur.code, 'SOURCE_INCONNUE');
  assert.ok(corps.erreur.message.length > 0);
});

test('app.js : route inconnue -> 404 JSON, pas la page HTML d\'Express', async () => {
  const r = await fetch(`${base}/api/nimp?session=abc`);
  assert.strictEqual(r.status, 404);
  const corps = await r.json();
  assert.strictEqual(corps.erreur.code, 'ROUTE_INCONNUE');
});

test('app.js : Swagger UI sert la spécification du lot 4', async () => {
  const r = await fetch(`${base}/api-docs/`);
  assert.strictEqual(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/html/);
  const page = await r.text();
  assert.match(page, /Swagger UI/);
});
