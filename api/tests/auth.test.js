// Tests des routes auth, admin, accueil et des images statiques (C04, C05, C06, C09).
// Les tests sans base (validation, 401, images statiques, Swagger) tournent toujours.
// Les tests MySQL tournent si la base est accessible (sinon ignorés proprement).
const test = require('node:test');
const assert = require('node:assert');

const app = require('../app');
const { testerConnexion, fermerPool, pool } = require('../config/db');
const { spec } = require('../config/swagger');

let serveur;
let base;
let dbOk = false;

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

function ignorerSansBase(t) {
  if (!dbOk) {
    t.skip('base MySQL indisponible');
    return true;
  }
  return false;
}

async function appel(chemin, options = {}) {
  const res = await fetch(`${base}${chemin}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const texte = await res.text();
  return { statut: res.status, corps: texte ? JSON.parse(texte) : null, res };
}

test('GET /graphiques/causes_retards.png sert l\'image sans session', async () => {
  const res = await fetch(`${base}/graphiques/causes_retards.png`);
  assert.strictEqual(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /image\/png/);
});

test('Swagger fusionné liste toutes les familles de routes', () => {
  const routesAttendues = [
    '/auth/login',
    '/auth/register',
    '/admin/utilisateurs',
    '/admin/utilisateurs/{id}',
    '/accueil',
    '/accueil/texte',
    '/accueil/carrousel/{id}',
    '/villes',
    '/sources',
    '/sources/{source}/enregistrements',
    '/sources/{source}/statistiques',
    '/villes/{ville}/evolution',
    '/analyses/correlation',
  ];
  for (const chemin of routesAttendues) {
    assert.ok(spec.paths[chemin], `Route manquante dans Swagger : ${chemin}`);
  }
  assert.strictEqual(spec.info.title, 'API SAE S3 Groupe 7 — TGV & Météo');
  assert.deepStrictEqual(spec.paths['/auth/login'].post.security, []);
  assert.deepStrictEqual(spec.paths['/auth/register'].post.security, []);
  assert.deepStrictEqual(spec.paths['/accueil'].get.security, []);
  assert.ok(spec.components.securitySchemes.session);
  assert.ok(spec.components.schemas.Utilisateur);
  assert.ok(spec.components.schemas.ImageCarrousel);
  assert.ok(spec.components.schemas.Erreur);

  // Vérifie que tous les operationId sont uniques et renseignés.
  const ids = new Set();
  for (const [chemin, methodes] of Object.entries(spec.paths)) {
    for (const [verbe, op] of Object.entries(methodes)) {
      assert.ok(op.operationId, `operationId manquant : ${verbe.toUpperCase()} ${chemin}`);
      assert.ok(!ids.has(op.operationId), `operationId dupliqué : ${op.operationId}`);
      ids.add(op.operationId);
    }
  }
});

test('POST /api/auth/register valide login et mot de passe (400)', async () => {
  const r1 = await appel('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ login: '   ', password: 'motdepasse123' }),
  });
  assert.strictEqual(r1.statut, 400);

  const r2 = await appel('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ login: 'alice', password: 'court' }),
  });
  assert.strictEqual(r2.statut, 400);

  const r3 = await appel('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ login: 'alice', password: 'a'.repeat(73) }),
  });
  assert.strictEqual(r3.statut, 400);
});

test('Routes privées admin et accueil exigent une session (401)', async () => {
  const r1 = await appel('/api/admin/utilisateurs');
  assert.strictEqual(r1.statut, 401);

  const r2 = await appel('/api/admin/utilisateurs/2', { method: 'DELETE' });
  assert.strictEqual(r2.statut, 401);

  const r3 = await appel('/api/accueil/texte', {
    method: 'PUT',
    body: JSON.stringify({ contenu: 'Test' }),
  });
  assert.strictEqual(r3.statut, 401);

  const r4 = await appel('/api/accueil/carrousel/1', {
    method: 'PUT',
    body: JSON.stringify({ url: '/graphiques/causes_retards.png' }),
  });
  assert.strictEqual(r4.statut, 401);
});

test('PUT /api/accueil validation (400 sans base)', async () => {
  const r1 = await appel('/api/accueil/texte?session=abc', {
    method: 'PUT',
    body: JSON.stringify({ contenu: '   ' }),
  });
  assert.strictEqual(r1.statut, 400);

  const r2 = await appel('/api/accueil/carrousel/1?session=abc', {
    method: 'PUT',
    body: JSON.stringify({ url: 'javascript:alert(1)' }),
  });
  assert.strictEqual(r2.statut, 400);

  const r3 = await appel('/api/accueil/carrousel/abc?session=abc', {
    method: 'PUT',
    body: JSON.stringify({ url: '/graphiques/causes_retards.png' }),
  });
  assert.strictEqual(r3.statut, 400);
});

test('Cycle auth + admin avec MySQL', async (t) => {
  if (ignorerSansBase(t)) return;
  const loginTest = `test_${Date.now()}`;
  const password = 'motdepasse123';

  const ins = await appel('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ login: loginTest.toUpperCase(), password }),
  });
  assert.strictEqual(ins.statut, 201);
  assert.strictEqual(ins.corps.user.login, loginTest);
  assert.strictEqual(ins.corps.user.role, 'user');
  assert.strictEqual(ins.corps.user.mot_de_passe_hash, undefined);

  const doublon = await appel('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ login: loginTest, password }),
  });
  assert.strictEqual(doublon.statut, 409);

  const ko = await appel('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ login: loginTest, password: 'mauvaispassword' }),
  });
  assert.strictEqual(ko.statut, 401);
  assert.strictEqual(ko.corps.erreur.message, 'Login ou mot de passe incorrect.');

  const ok = await appel('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ login: loginTest, password }),
  });
  assert.strictEqual(ok.statut, 200);
  assert.ok(ok.corps.sessionId);
  assert.strictEqual(ok.corps.user.mot_de_passe_hash, undefined);

  const liste = await appel(`/api/admin/utilisateurs?session=${ok.corps.sessionId}`);
  assert.strictEqual(liste.statut, 200);
  assert.ok(liste.corps.utilisateurs.every((u) => u.mot_de_passe_hash === undefined));

  const suppr = await appel(`/api/admin/utilisateurs/${ins.corps.user.id}?session=${ok.corps.sessionId}`, {
    method: 'DELETE',
  });
  assert.strictEqual(suppr.statut, 204);

  const suppr404 = await appel(`/api/admin/utilisateurs/${ins.corps.user.id}?session=${ok.corps.sessionId}`, {
    method: 'DELETE',
  });
  assert.strictEqual(suppr404.statut, 404);
});

test('GET/PUT /api/accueil avec MySQL', async (t) => {
  if (ignorerSansBase(t)) return;
  const avant = await appel('/api/accueil');
  assert.strictEqual(avant.statut, 200);
  assert.ok(Array.isArray(avant.corps.images));

  const mod = await appel('/api/accueil/texte?session=abc', {
    method: 'PUT',
    body: JSON.stringify({ contenu: 'Texte temporaire test' }),
  });
  assert.strictEqual(mod.statut, 200);
  const apres = await appel('/api/accueil');
  assert.strictEqual(apres.corps.texte, 'Texte temporaire test');

  // Restaurer le texte d'origine
  await pool.query('UPDATE texte_accueil SET contenu = ? WHERE id = 1', [avant.corps.texte]);
});
