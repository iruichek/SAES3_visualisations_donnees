const { ErreurHttp } = require('../utils/erreurs');

/**
 * Vérifie la présence du paramètre `session`, obligatoire pour toutes les
 * routes de l'API (phase S3).
 *
 * TODO S4 : valider le jeton transmis dans l'en-tête `Authorization` avec le
 * lot 3, au lieu de ce simple contrôle de présence.
 */
function verifierSession(req, res, next) {
  const { session } = req.query;

  if (typeof session !== 'string' || session.trim() === '') {
    return next(
      new ErreurHttp(
        401,
        'NON_AUTHENTIFIE',
        'Le paramètre « session » est obligatoire.',
      ),
    );
  }

  return next();
}

module.exports = { verifierSession };
