// Contrôleur de la page d'accueil : lecture (publique) et mise à jour (admin/session).
const accueilService = require('../services/accueil.service');
const { ErreurHttp } = require('../utils/erreurs');

function urlValide(valeur) {
  if (typeof valeur !== 'string') return false;
  const propre = valeur.trim();
  if (!propre || propre.length > 255) return false;
  if (propre.startsWith('/') && !propre.startsWith('//')) return true;
  try {
    const parsed = new URL(propre);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function lire(req, res, next) {
  try {
    const contenu = await accueilService.lireAccueil();
    res.status(200).json(contenu);
  } catch (err) {
    next(err);
  }
}

async function modifierTexte(req, res, next) {
  try {
    const contenu = req.body?.contenu;
    if (typeof contenu !== 'string' || !contenu.trim()) {
      throw new ErreurHttp(400, 'CONTENU_INVALIDE', 'Le texte d’accueil ne peut pas être vide.');
    }
    const resultat = await accueilService.modifierTexte(contenu.trim());
    res.status(200).json(resultat);
  } catch (err) {
    next(err);
  }
}

async function modifierImage(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ErreurHttp(400, 'ID_INVALIDE', "L'identifiant de l'image doit être un entier positif.");
    }
    const url = req.body?.url;
    if (!urlValide(url)) {
      throw new ErreurHttp(
        400,
        'URL_INVALIDE',
        'Utilise une URL http(s) ou un chemin vers une image du site.',
      );
    }
    const image = await accueilService.modifierImage(id, url.trim());
    res.status(200).json({ image });
  } catch (err) {
    next(err);
  }
}

module.exports = { lire, modifierTexte, modifierImage };
