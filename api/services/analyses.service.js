// Service « analyses » : données pour l'analyse descriptive et les 2 graphiques.
// PHASE ACTUELLE : réponses fixes (voir donnees-fixes.js). Les paramètres sont déjà validés
// par le contrôleur ; ils sont repris dans la réponse comme le fera la vraie version.
// Plus tard : requêtes SQL préparées (liste blanche déjà vérifiée par validation.js).
const fixes = require('./donnees-fixes');

async function listerEnregistrements({ source, champ, ville, echo, page, limite }) {
  const { total, lignes } = fixes.ENREGISTREMENTS;
  const pages = Math.ceil(total / limite);
  const visibles = page <= pages ? lignes.slice(0, limite) : [];
  return {
    source, champ, ville, debut: echo.debut, fin: echo.fin,
    total, page, limite, pages,
    enregistrements: visibles.map((l) => ({ ...l, ville: ville ?? l.ville })),
  };
}

async function calculerStatistiques({ source, champ, ville, echo }) {
  return { source, champ, ville, debut: echo.debut, fin: echo.fin, statistiques: fixes.STATISTIQUES };
}

async function evolutionVille({ ville, variableMeteo, echo }) {
  const serie = fixes.EVOLUTION.map((p) => ({
    ...p,
    meteo: { variable: variableMeteo, valeur: p.meteo.valeur },
  }));
  return { ville, variable_meteo: variableMeteo, debut: echo.debut, fin: echo.fin, total: serie.length, serie };
}

async function correlation({ variableMeteo, ville, saison, anneeDebut, anneeFin }) {
  return {
    variable_meteo: variableMeteo,
    saison: saison ? saison.nom : null,
    annee_debut: anneeDebut,
    annee_fin: anneeFin,
    ville,
    total: fixes.CORRELATION.total,
    points: fixes.CORRELATION.points,
  };
}

module.exports = { listerEnregistrements, calculerStatistiques, evolutionVille, correlation };
