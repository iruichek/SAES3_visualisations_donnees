// Service « référentiels » : villes et sources disponibles.
// PHASE ACTUELLE : réponses fixes. Plus tard : requête SQL préparée sur la table des villes.
// Les fonctions sont déjà async : quand on passera à MySQL, leur signature ne changera pas.
const fixes = require('./donnees-fixes');
const { SOURCES } = require('../config/listes-blanches');

async function listerNomsVilles() {
  return fixes.VILLES;
}

async function listerVilles() {
  const noms = await listerNomsVilles();
  return { total: noms.length, villes: noms.map((nom) => ({ nom })) };
}

async function listerSources() {
  const sources = Object.keys(SOURCES).map((id) => ({
    id,
    periode: fixes.PERIODES[id],
    champs: SOURCES[id].champs,
  }));
  return { total: sources.length, sources };
}

module.exports = { listerNomsVilles, listerVilles, listerSources };
