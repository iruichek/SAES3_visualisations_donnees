// Contrôleur « analyses » : lit req.params / req.query (tout est du texte), valide avec
// utils/validation.js, appelle le service, répond. L'ordre de validation suit le cours :
// d'abord la ressource du chemin (404), puis les paramètres de query (400).
const v = require('../utils/validation');
const referentiels = require('../services/referentiels.service');
const analyses = require('../services/analyses.service');

// Ville facultative en query : null si absente, 400 si inconnue
async function lireVilleFacultative(ville) {
  if (ville === undefined) return null;
  return v.validerVille(ville, await referentiels.listerNomsVilles(), false);
}

// Dates telles que l'utilisateur les a écrites, reprises dans la réponse
const echoPeriode = (q) => ({ debut: q.debut ?? null, fin: q.fin ?? null });

// US-32, US-34
async function enregistrements(req, res, next) {
  try {
    const source = v.validerSource(req.params.source);
    const champ = v.validerChamp(source, req.query.champ);
    const ville = await lireVilleFacultative(req.query.ville);
    const periode = v.validerPeriode(req.query.debut, req.query.fin);
    const pagination = v.validerPagination(req.query.page, req.query.limite);
    res.json(await analyses.listerEnregistrements({
      source, champ, ville, periode, echo: echoPeriode(req.query), ...pagination,
    }));
  } catch (err) {
    next(err);
  }
}

// US-33
async function statistiques(req, res, next) {
  try {
    const source = v.validerSource(req.params.source);
    const champ = v.validerChamp(source, req.query.champ);
    const ville = await lireVilleFacultative(req.query.ville);
    const periode = v.validerPeriode(req.query.debut, req.query.fin);
    res.json(await analyses.calculerStatistiques({
      source, champ, ville, periode, echo: echoPeriode(req.query),
    }));
  } catch (err) {
    next(err);
  }
}

// US-36 : la ville est dans le chemin -> 404 si elle n'existe pas
async function evolution(req, res, next) {
  try {
    const ville = v.validerVille(req.params.ville, await referentiels.listerNomsVilles(), true);
    const variableMeteo = v.validerVariableMeteo(req.query.variable_meteo);
    const periode = v.validerPeriode(req.query.debut, req.query.fin);
    res.json(await analyses.evolutionVille({ ville, variableMeteo, periode, echo: echoPeriode(req.query) }));
  } catch (err) {
    next(err);
  }
}

// US-37
async function correlation(req, res, next) {
  try {
    const variableMeteo = v.validerVariableMeteo(req.query.variable_meteo);
    const ville = await lireVilleFacultative(req.query.ville);
    const saison = v.validerSaison(req.query.saison);
    const { anneeDebut, anneeFin } = v.validerAnnees(req.query.annee_debut, req.query.annee_fin);
    res.json(await analyses.correlation({ variableMeteo, ville, saison, anneeDebut, anneeFin }));
  } catch (err) {
    next(err);
  }
}

module.exports = { enregistrements, statistiques, evolution, correlation };
