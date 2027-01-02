// Service « référentiels » : villes et sources disponibles.
// Les requêtes SQL sont dans services/requetes.js ; la connexion vient du lot 3
// (config/db.js). pool.query est utilisé (pas execute) pour LIMIT/OFFSET et les "?".
const { pool } = require('../config/db');
const { SOURCES } = require('../config/listes-blanches');
const { sqlVilles, sqlPeriodeSource, formaterVilles } = require('./requetes');

// Noms des villes (tableau de chaînes) pour valider le filtre `ville`.
async function listerNomsVilles() {
  const { sql, params } = sqlVilles();
  const [lignes] = await pool.query(sql, params);
  return formaterVilles(lignes).map((v) => v.nom);
}

async function listerVilles() {
  const { sql, params } = sqlVilles();
  const [lignes] = await pool.query(sql, params);
  const villes = formaterVilles(lignes);
  return { total: villes.length, villes };
}

// Première et dernière date de la source, au format AAAA-MM (null si table vide).
async function lirePeriodeSource(source) {
  const { sql, params } = sqlPeriodeSource(source);
  const [lignes] = await pool.query(sql, params);
  const ligne = lignes[0] ?? {};
  return { debut: ligne.debut ?? null, fin: ligne.fin ?? null };
}

async function listerSources() {
  const sources = await Promise.all(
    Object.keys(SOURCES).map(async (id) => ({
      id,
      periode: await lirePeriodeSource(id),
      champs: SOURCES[id].champs,
    })),
  );
  return { total: sources.length, sources };
}

module.exports = { listerNomsVilles, listerVilles, listerSources };
