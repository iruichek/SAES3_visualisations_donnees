// Service d'administration des utilisateurs (table `utilisateur`).
const { pool } = require('../config/db');
const { ErreurHttp } = require('../utils/erreurs');

async function listerUtilisateurs() {
  const [lignes] = await pool.query(
    'SELECT id, login, role FROM utilisateur ORDER BY id',
  );
  return lignes;
}

async function supprimerUtilisateur(id) {
  const [lignes] = await pool.query(
    'SELECT id, role FROM utilisateur WHERE id = ?',
    [id],
  );
  const compte = lignes[0];

  if (!compte) {
    throw new ErreurHttp(404, 'UTILISATEUR_INCONNU', `Aucun utilisateur avec l'id ${id}.`);
  }
  if (compte.role === 'admin') {
    throw new ErreurHttp(403, 'SUPPRESSION_ADMIN_INTERDITE', 'Impossible de supprimer un compte admin.');
  }

  await pool.query('DELETE FROM utilisateur WHERE id = ?', [id]);
}

module.exports = { listerUtilisateurs, supprimerUtilisateur };
