// Contrôleur d'administration des utilisateurs.
const adminService = require('../services/admin.service');
const { ErreurHttp } = require('../utils/erreurs');

async function lister(req, res, next) {
  try {
    const utilisateurs = await adminService.listerUtilisateurs();
    res.status(200).json({ utilisateurs });
  } catch (err) {
    next(err);
  }
}

async function supprimer(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ErreurHttp(400, 'ID_INVALIDE', "L'identifiant utilisateur doit être un entier positif.");
    }
    await adminService.supprimerUtilisateur(id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

module.exports = { lister, supprimer };
