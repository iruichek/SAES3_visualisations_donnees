// Format d'erreur commun : { "erreur": { "code": "...", "message": "..." } }
// Un service ou un contrôleur fait `throw new ErreurHttp(400, 'CHAMP_INVALIDE', '...')`,
// et le gestionnaire ci-dessous (à brancher en DERNIER dans app.js) répond au client.

class ErreurHttp extends Error {
  constructor(statut, code, message) {
    super(message);
    this.statut = statut;
    this.code = code;
  }
}

// Express reconnaît un gestionnaire d'erreurs à ses 4 paramètres : ne pas en retirer un.
// eslint-disable-next-line no-unused-vars
function gestionnaireErreurs(err, req, res, next) {
  if (err instanceof ErreurHttp) {
    return res.status(err.statut).json({ erreur: { code: err.code, message: err.message } });
  }
  console.error(err); // le détail reste dans le terminal du serveur, jamais chez le client
  return res.status(500).json({
    erreur: { code: 'ERREUR_INTERNE', message: 'Une erreur est survenue sur le serveur.' },
  });
}

module.exports = { ErreurHttp, gestionnaireErreurs };
