// Service « analyses » : données pour l'analyse descriptive et les 2 graphiques.
// Les paramètres sont déjà validés par le contrôleur (listes blanches vérifiées
// par utils/validation.js, et revérifiées dans services/requetes.js).
const { pool } = require('../config/db');
const { calculerStatistiques: calculerStats } = require('../utils/statistiques');
const r = require('./requetes');

// Exécute une requête { sql, params } de services/requetes.js et renvoie ses lignes.
async function lire(requete) {
  const [lignes] = await pool.query(requete.sql, requete.params);
  return lignes;
}

async function listerEnregistrements({ source, champ, ville, periode, echo, page, limite, decalage }) {
  const filtres = { source, champ, ville, periode };
  const [lignesTotal, lignes] = await Promise.all([
    lire(r.sqlCompterEnregistrements(filtres)),
    lire(r.sqlEnregistrements({ ...filtres, limite, decalage })),
  ]);
  const total = Number(lignesTotal[0]?.total ?? 0);
  const pages = Math.ceil(total / limite);
  return {
    source, champ, ville, debut: echo.debut, fin: echo.fin,
    total, page, limite, pages,
    enregistrements: r.formaterEnregistrements(lignes),
  };
}

async function calculerStatistiques({ source, champ, ville, periode, echo }) {
  const lignes = await lire(r.sqlValeursPourStatistiques({ source, champ, ville, periode }));
  const statistiques = calculerStats(r.formaterValeurs(lignes));
  return { source, champ, ville, debut: echo.debut, fin: echo.fin, statistiques };
}

async function evolutionVille({ ville, variableMeteo, periode, echo }) {
  const lignes = await lire(r.sqlEvolution({ ville, variableMeteo, periode }));
  const serie = r.formaterEvolution(lignes, variableMeteo);
  return {
    ville,
    variable_meteo: variableMeteo,
    debut: echo.debut,
    fin: echo.fin,
    total: serie.length,
    serie,
  };
}

async function correlation({ variableMeteo, ville, saison, anneeDebut, anneeFin }) {
  const lignes = await lire(r.sqlCorrelation({ variableMeteo, ville, saison, anneeDebut, anneeFin }));
  const points = r.formaterCorrelation(lignes);
  return {
    variable_meteo: variableMeteo,
    saison: saison ? saison.nom : null,
    annee_debut: anneeDebut,
    annee_fin: anneeFin,
    ville,
    total: points.length,
    points,
  };
}

module.exports = { listerEnregistrements, calculerStatistiques, evolutionVille, correlation };
