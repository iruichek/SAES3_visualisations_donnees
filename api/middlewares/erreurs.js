/**
 * Route inconnue : réponse JSON cohérente avec le contrat d'API.
 */
function routeInconnue(req, res) {
  res.status(404).json({
    erreur: {
      code: 'ROUTE_INCONNUE',
      message: `La route ${req.method} ${req.originalUrl} n'existe pas.`,
    },
  });
}

module.exports = { routeInconnue };
