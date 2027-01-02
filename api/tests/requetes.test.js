// Tests de services/requetes.js
//
// 1) Les tests "sans base" tournent toujours : ils vérifient les requêtes générées
//    (listes autorisées, ordre des paramètres).
// 2) Les tests "avec base" ne tournent que si la base MySQL est prête. Ils comparent les
//    résultats aux valeurs de référence du contrat (Lyon en 2023, hiver 2023-2024...).
//
// Pour lancer aussi ceux avec la base (nécessite mysql2 : npm install mysql2) :
//   Git Bash :    TEST_DB=1 DB_HOST=localhost DB_USER=... DB_PASSWORD=... DB_NAME=sae_tgv_meteo node --test
//   (DB_PORT est facultatif, 3306 par défaut)
const test = require('node:test');
const assert = require('node:assert');
const r = require('../services/requetes');
const { calculerStatistiques } = require('../utils/statistiques');
const { validerPeriode, validerSaison } = require('../utils/validation');

// Valeurs de référence du contrat (calculées sur les données réelles).
// Elles vivaient dans services/donnees-fixes.js, supprimé depuis le branchement sur MySQL.
const reference = {
  PERIODES: {
    tgv: { debut: '2018-01', fin: '2026-09' },
  },
  ENREGISTREMENTS: {
    total: 72,
    lignes: [
      {
        ville: 'Lyon',
        date: '2023-01-01',
        valeur: 0.2433,
        contexte: 'LYON PART DIEU → LILLE (NATIONAL)',
      },
      {
        ville: 'Lyon',
        date: '2023-01-01',
        valeur: 0.2236,
        contexte: 'LYON PART DIEU → MARNE LA VALLEE (NATIONAL)',
      },
      {
        ville: 'Lyon',
        date: '2023-01-01',
        valeur: 0.1721,
        contexte: 'LYON PART DIEU → MARSEILLE ST CHARLES (NATIONAL)',
      },
    ],
  },
  STATISTIQUES: {
    effectif: 72,
    moyenne: 0.1787,
    mediane: 0.1874,
    mode: null,
    ecart_type: 0.0794,
    min: 0.0333,
    max: 0.3646,
  },
  EVOLUTION: [
    { mois: '2023-01', taux_retard: 0.1499, nb_train_prevu: 2115, nb_train_retard_arrivee: 317, nb_annulation: 103, meteo: { variable: 'precip_cumul_mm', valeur: 53.2 } },
    { mois: '2023-02', taux_retard: 0.1588, nb_train_prevu: 1876, nb_train_retard_arrivee: 298, nb_annulation: 79, meteo: { variable: 'precip_cumul_mm', valeur: 6.0 } },
    { mois: '2023-03', taux_retard: 0.1304, nb_train_prevu: 2186, nb_train_retard_arrivee: 285, nb_annulation: 663, meteo: { variable: 'precip_cumul_mm', valeur: 104.9 } },
    { mois: '2023-04', taux_retard: 0.1871, nb_train_prevu: 2100, nb_train_retard_arrivee: 393, nb_annulation: 75, meteo: { variable: 'precip_cumul_mm', valeur: 72.3 } },
    { mois: '2023-05', taux_retard: 0.167, nb_train_prevu: 2198, nb_train_retard_arrivee: 367, nb_annulation: 31, meteo: { variable: 'precip_cumul_mm', valeur: 94.3 } },
    { mois: '2023-06', taux_retard: 0.2146, nb_train_prevu: 2144, nb_train_retard_arrivee: 460, nb_annulation: 16, meteo: { variable: 'precip_cumul_mm', valeur: 86.6 } },
  ],
  CORRELATION: {
    total: 282,
    points: [
      { ville: 'Aix-en-Provence', mois: '2023-01', valeur_meteo: 1, taux_retard: 0.0924, nb_train_prevu: 433 },
      { ville: 'Angers', mois: '2023-01', valeur_meteo: 0, taux_retard: 0.1016, nb_train_prevu: 551 },
      { ville: 'Angoulême', mois: '2023-01', valeur_meteo: 0, taux_retard: 0.1108, nb_train_prevu: 334 },
    ],
  },
};

// ---------------------------------------------------------------------
// Sans base
// ---------------------------------------------------------------------
test('requêtes : une source, un champ ou une variable hors liste est refusé', () => {
  const periode = { debut: null, fin: null };
  assert.throws(() => r.sqlEnregistrements({ source: 'utilisateur', champ: 'login', ville: null, periode, limite: 10, decalage: 0 }), /Source non autorisée/);
  assert.throws(() => r.sqlEnregistrements({ source: 'tgv', champ: '1; DROP TABLE tgv', ville: null, periode, limite: 10, decalage: 0 }), /Champ non autorisé/);
  assert.throws(() => r.sqlEvolution({ ville: 'Lyon', variableMeteo: 'id; DROP TABLE ville', periode }), /Variable météo non autorisée/);
  assert.throws(() => r.sqlCorrelation({ variableMeteo: 'humidite', ville: null, saison: null, anneeDebut: null, anneeFin: null }), /Variable météo non autorisée/);
});

test('requêtes : les valeurs de l\'utilisateur passent par des "?", jamais dans le texte SQL', () => {
  const { sql, params } = r.sqlEnregistrements({
    source: 'tgv', champ: 'taux_retard', ville: "Lyon'; DROP TABLE tgv; --",
    periode: { debut: '2023-01-01', fin: '2023-12-31' }, limite: 3, decalage: 6,
  });
  assert.ok(!sql.includes('DROP'));
  assert.deepStrictEqual(params, ["Lyon'; DROP TABLE tgv; --", '2023-01-01', '2023-12-31', 3, 6]);
});

test('requêtes : sans filtre, pas de paramètre en trop', () => {
  const { params } = r.sqlValeursPourStatistiques({ source: 'meteo_mensuelle', champ: 'temp_moy_c', ville: null, periode: { debut: null, fin: null } });
  assert.deepStrictEqual(params, []);
});

test('requêtes : la saison ajoute un "?" par mois', () => {
  const { sql, params } = r.sqlCorrelation({ variableMeteo: 'temp_moy_c', ville: null, saison: validerSaison('hiver'), anneeDebut: 2023, anneeFin: 2024 });
  assert.ok(sql.includes('MONTH(mois) IN (?, ?, ?)'));
  assert.deepStrictEqual(params, [12, 1, 2, 2023, 2024]);
});

// ---------------------------------------------------------------------
// Avec base (ignorés si TEST_DB n'est pas défini)
// ---------------------------------------------------------------------
const avecBase = process.env.TEST_DB ? test : test.skip;
let pool;

test.before(async () => {
  if (!process.env.TEST_DB) return;
  const mysql = require('mysql2/promise');
  pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'sae_tgv_meteo',
  });
});
test.after(async () => { if (pool) await pool.end(); });

const lire = async ({ sql, params }) => (await pool.query(sql, params))[0];
const lyon2023 = { source: 'tgv', champ: 'taux_retard', ville: 'Lyon', periode: validerPeriode('2023-01', '2023-12') };

avecBase('base : 47 villes, les mêmes que dans le contrat', async () => {
  const villes = r.formaterVilles(await lire(r.sqlVilles()));
  assert.strictEqual(villes.length, 47);
  assert.deepStrictEqual(villes.slice(0, 3).map((v) => v.nom), ['Aix-en-Provence', 'Angers', 'Angoulême']);
});

avecBase('base : période des sources', async () => {
  const [tgv] = await lire(r.sqlPeriodeSource('tgv'));
  assert.deepStrictEqual({ debut: tgv.debut, fin: tgv.fin }, reference.PERIODES.tgv);
});

avecBase('base : enregistrements Lyon 2023 = exemple du contrat', async () => {
  const [{ total }] = await lire(r.sqlCompterEnregistrements(lyon2023));
  assert.strictEqual(Number(total), reference.ENREGISTREMENTS.total); // 72
  const lignes = await lire(r.sqlEnregistrements({ ...lyon2023, limite: 3, decalage: 0 }));
  assert.deepStrictEqual(r.formaterEnregistrements(lignes), reference.ENREGISTREMENTS.lignes);
});

avecBase('base : pagination (page 2 différente de la page 1)', async () => {
  const p1 = await lire(r.sqlEnregistrements({ ...lyon2023, limite: 3, decalage: 0 }));
  const p2 = await lire(r.sqlEnregistrements({ ...lyon2023, limite: 3, decalage: 3 }));
  assert.strictEqual(p2.length, 3);
  assert.notDeepStrictEqual(p1, p2);
});

avecBase('base : statistiques Lyon 2023 = valeurs de référence (pandas)', async () => {
  const valeurs = r.formaterValeurs(await lire(r.sqlValeursPourStatistiques(lyon2023)));
  assert.deepStrictEqual(calculerStatistiques(valeurs), reference.STATISTIQUES);
});

avecBase('base : source météo mensuelle', async () => {
  const lignes = await lire(r.sqlEnregistrements({
    source: 'meteo_mensuelle', champ: 'temp_moy_c', ville: 'Lyon', periode: validerPeriode('2023-01', '2023-12'), limite: 100, decalage: 0,
  }));
  assert.strictEqual(lignes.length, 12);
  assert.strictEqual(r.formaterEnregistrements(lignes)[0].contexte, null);
});

avecBase('base : évolution Lyon janvier-juin 2023 = exemple du contrat', async () => {
  const lignes = await lire(r.sqlEvolution({ ville: 'Lyon', variableMeteo: 'precip_cumul_mm', periode: validerPeriode('2023-01', '2023-06') }));
  assert.deepStrictEqual(r.formaterEvolution(lignes, 'precip_cumul_mm'), reference.EVOLUTION);
});

avecBase('base : corrélation hiver 2023-2024 = exemple du contrat', async () => {
  const lignes = await lire(r.sqlCorrelation({
    variableMeteo: 'nb_jours_vent_fort', ville: null, saison: validerSaison('hiver'), anneeDebut: 2023, anneeFin: 2024,
  }));
  const points = r.formaterCorrelation(lignes);
  assert.strictEqual(points.length, reference.CORRELATION.total); // 282
  assert.deepStrictEqual(points.slice(0, 3), reference.CORRELATION.points);
});

avecBase('base : une ville sans résultat donne une liste vide, pas une erreur', async () => {
  const lignes = await lire(r.sqlEnregistrements({
    source: 'tgv', champ: 'taux_retard', ville: 'Lyon', periode: validerPeriode('1999-01', '1999-12'), limite: 10, decalage: 0,
  }));
  assert.deepStrictEqual(lignes, []);
});
