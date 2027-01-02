// Service d'authentification : connexion et inscription (table `utilisateur`).
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');

const { pool } = require('../config/db');
const { ErreurHttp } = require('../utils/erreurs');

function utilisateurPublic(ligne) {
  return { id: ligne.id, login: ligne.login, role: ligne.role };
}

async function login(identifiant, password) {
  const [lignes] = await pool.query(
    'SELECT id, login, mot_de_passe_hash, role FROM utilisateur WHERE login = ?',
    [identifiant],
  );
  const compte = lignes[0];

  if (!compte || !(await bcrypt.compare(password, compte.mot_de_passe_hash))) {
    throw new ErreurHttp(401, 'IDENTIFIANTS_INVALIDES', 'Login ou mot de passe incorrect.');
  }

  return {
    user: utilisateurPublic(compte),
    sessionId: crypto.randomUUID(),
  };
}

async function register(identifiant, password) {
  const hash = await bcrypt.hash(password, 10);
  try {
    const [resultat] = await pool.query(
      'INSERT INTO utilisateur (login, mot_de_passe_hash, role) VALUES (?, ?, ?)',
      [identifiant, hash, 'user'],
    );
    return { id: resultat.insertId, login: identifiant, role: 'user' };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new ErreurHttp(409, 'LOGIN_DEJA_UTILISE', 'Ce login est déjà utilisé.');
    }
    throw err;
  }
}

module.exports = { login, register };
