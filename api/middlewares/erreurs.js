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

/**
 * Gestionnaire d'erreurs global. Il doit garder ses quatre paramètres pour
 * qu'Express le reconnaisse comme tel.
 */
function gestionErreur(err, req, res, next) {
  const statut = Number.isInteger(err.statut) ? err.statut : 500;
  const code = err.code || 'ERREUR_INTERNE';

  // Les erreurs métier (501 en attendant MySQL) ne sont pas des incidents :
  // seules les erreurs serveur inattendues sont journalisées.
  if (statut >= 500 && !err.code) {
    console.error(err);
  }

  res.status(statut).json({
    erreur: {
      code,
      // Un message métier n'est renvoyé que si l'erreur a été créée avec un code.
      message: err.code ? err.message : 'Erreur interne du serveur.',
    },
  });
}

module.exports = { routeInconnue, gestionErreur };
