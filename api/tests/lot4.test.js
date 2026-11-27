// Lancer depuis le dossier api/ :  node --test
const test = require('node:test');
const assert = require('node:assert');
const { calculerStatistiques } = require('../utils/statistiques');
const v = require('../utils/validation');
const { ErreurHttp, gestionnaireErreurs } = require('../utils/erreurs');

const code = (statut, codeErreur) => (e) => e instanceof ErreurHttp && e.statut === statut && e.code === codeErreur;

test('statistiques : cas simple [1,2,3,4]', () => {
  assert.deepStrictEqual(calculerStatistiques([1, 2, 3, 4]), {
    effectif: 4, moyenne: 2.5, mediane: 2.5, mode: null, ecart_type: 1.291, min: 1, max: 4,
  });
});

test('statistiques : mode multiple', () => {
  assert.deepStrictEqual(calculerStatistiques([1, 2, 2, 3, 3]).mode, [2, 3]);
});

test('statistiques : valeurs nulles ignorées', () => {
  const s = calculerStatistiques([1, null, 3, undefined, NaN]);
  assert.strictEqual(s.effectif, 2);
  assert.strictEqual(s.moyenne, 2);
});

test('statistiques : liste vide', () => {
  assert.deepStrictEqual(calculerStatistiques([]), {
    effectif: 0, moyenne: null, mediane: null, mode: null, ecart_type: null, min: null, max: null,
  });
});

test('statistiques : une seule valeur -> écart-type null', () => {
  assert.strictEqual(calculerStatistiques([5]).ecart_type, null);
});

test('période : AAAA-MM devient 1er et dernier jour du mois', () => {
  assert.deepStrictEqual(v.validerPeriode('2023-01', '2023-12'), { debut: '2023-01-01', fin: '2023-12-31' });
  assert.strictEqual(v.validerPeriode(undefined, '2024-02').fin, '2024-02-29'); // année bissextile
});

test('période : absente, mal formée ou inversée', () => {
  assert.deepStrictEqual(v.validerPeriode(undefined, undefined), { debut: null, fin: null });
  assert.throws(() => v.validerPeriode('2023-13', undefined), code(400, 'PERIODE_INVALIDE'));
  assert.throws(() => v.validerPeriode('2023-02-30', undefined), code(400, 'PERIODE_INVALIDE'));
  assert.throws(() => v.validerPeriode('deux-mille', undefined), code(400, 'PERIODE_INVALIDE'));
  assert.throws(() => v.validerPeriode('2024-05', '2023-01'), code(400, 'PERIODE_INVALIDE'));
});

test('années : valides et invalides', () => {
  assert.deepStrictEqual(v.validerAnnees('2023', '2024'), { anneeDebut: 2023, anneeFin: 2024 });
  assert.throws(() => v.validerAnnees('23', undefined), code(400, 'PERIODE_INVALIDE'));
  assert.throws(() => v.validerAnnees('2025', '2024'), code(400, 'PERIODE_INVALIDE'));
});

test('saison', () => {
  assert.deepStrictEqual(v.validerSaison('hiver'), { nom: 'hiver', mois: [12, 1, 2] });
  assert.strictEqual(v.validerSaison(undefined), null);
  assert.throws(() => v.validerSaison('printemp'), code(400, 'SAISON_INVALIDE'));
});

test('pagination : défauts et bornes', () => {
  assert.deepStrictEqual(v.validerPagination(undefined, undefined), { page: 1, limite: 1000, decalage: 0 });
  assert.deepStrictEqual(v.validerPagination('3', '50'), { page: 3, limite: 50, decalage: 100 });
  assert.throws(() => v.validerPagination('0', undefined), code(400, 'PAGINATION_INVALIDE'));
  assert.throws(() => v.validerPagination(undefined, '20001'), code(400, 'PAGINATION_INVALIDE'));
  assert.throws(() => v.validerPagination('abc', undefined), code(400, 'PAGINATION_INVALIDE'));
});

test('source, champ, variable météo', () => {
  assert.strictEqual(v.validerSource('tgv'), 'tgv');
  assert.throws(() => v.validerSource('constructor'), code(404, 'SOURCE_INCONNUE'));
  assert.strictEqual(v.validerChamp('tgv', 'taux_retard'), 'taux_retard');
  assert.throws(() => v.validerChamp('tgv', 'foo'), code(400, 'CHAMP_INVALIDE'));
  assert.throws(() => v.validerChamp('tgv', undefined), code(400, 'CHAMP_INVALIDE'));
  assert.throws(() => v.validerChamp('tgv', ['taux_retard', 'x']), code(400, 'CHAMP_INVALIDE'));
  assert.strictEqual(v.validerVariableMeteo('temp_moy_c'), 'temp_moy_c');
  assert.throws(() => v.validerVariableMeteo('humidite'), code(400, 'VARIABLE_METEO_INVALIDE'));
});

test('ville : 404 dans le chemin, 400 en query', () => {
  const villes = ['Lyon', 'Lille'];
  assert.strictEqual(v.validerVille('Lyon', villes), 'Lyon');
  assert.throws(() => v.validerVille('Lyonn', villes, true), code(404, 'VILLE_INCONNUE'));
  assert.throws(() => v.validerVille('Lyonn', villes, false), code(400, 'VILLE_INCONNUE'));
});

test('gestionnaire : ErreurHttp -> format du contrat, autre erreur -> 500', () => {
  const reponse = () => ({ statut: null, corps: null, status(s) { this.statut = s; return this; }, json(c) { this.corps = c; return this; } });
  let r = reponse();
  gestionnaireErreurs(new ErreurHttp(401, 'NON_AUTHENTIFIE', 'Session manquante.'), {}, r, () => {});
  assert.strictEqual(r.statut, 401);
  assert.deepStrictEqual(r.corps, { erreur: { code: 'NON_AUTHENTIFIE', message: 'Session manquante.' } });

  r = reponse();
  const log = console.error; console.error = () => {};
  gestionnaireErreurs(new Error('boum'), {}, r, () => {});
  console.error = log;
  assert.strictEqual(r.statut, 500);
  assert.strictEqual(r.corps.erreur.code, 'ERREUR_INTERNE');
});
