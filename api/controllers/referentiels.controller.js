// Contrôleur « référentiels » : ne fait que répondre. Aucun paramètre à valider ici.
const service = require('../services/referentiels.service');

async function listerVilles(req, res, next) {
  try {
    res.json(await service.listerVilles());
  } catch (err) {
    next(err); // vers le gestionnaire d'erreurs
  }
}

async function listerSources(req, res, next) {
  try {
    res.json(await service.listerSources());
  } catch (err) {
    next(err);
  }
}

module.exports = { listerVilles, listerSources };
