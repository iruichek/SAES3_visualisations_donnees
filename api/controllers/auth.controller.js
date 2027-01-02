// Contrôleur d'authentification : POST /api/auth/login et POST /api/auth/register.
const authService = require('../services/auth.service');
const { ErreurHttp } = require('../utils/erreurs');

function normaliserLogin(login) {
  if (typeof login !== 'string') {
    throw new ErreurHttp(400, 'LOGIN_INVALIDE', 'Le login est obligatoire.');
  }
  const propre = login.trim().toLowerCase();
  if (!propre || propre.length > 50) {
    throw new ErreurHttp(400, 'LOGIN_INVALIDE', 'Le login doit contenir entre 1 et 50 caractères.');
  }
  return propre;
}

function verifierMotDePasse(password) {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new ErreurHttp(
      400,
      'MOT_DE_PASSE_INVALIDE',
      'Le mot de passe doit contenir au moins 8 caractères et au plus 72 octets.',
    );
  }
  return password;
}

async function login(req, res, next) {
  try {
    const corps = req.body ?? {};
    const identifiant = normaliserLogin(corps.login);
    if (typeof corps.password !== 'string' || !corps.password) {
      throw new ErreurHttp(401, 'IDENTIFIANTS_INVALIDES', 'Login ou mot de passe incorrect.');
    }
    const resultat = await authService.login(identifiant, corps.password);
    res.status(200).json(resultat);
  } catch (err) {
    next(err);
  }
}

async function register(req, res, next) {
  try {
    const corps = req.body ?? {};
    const identifiant = normaliserLogin(corps.login);
    const password = verifierMotDePasse(corps.password);
    const user = await authService.register(identifiant, password);
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, register };
