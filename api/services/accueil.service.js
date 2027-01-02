// Service de la page d'accueil (tables `texte_accueil` et `image_carrousel`).
const { pool } = require('../config/db');
const { ErreurHttp } = require('../utils/erreurs');

async function lireAccueil() {
  const [[lignesTexte], [images]] = await Promise.all([
    pool.query('SELECT contenu FROM texte_accueil WHERE id = 1'),
    pool.query('SELECT id, url, titre, ordre FROM image_carrousel ORDER BY ordre ASC, id ASC'),
  ]);

  return {
    texte: lignesTexte[0]?.contenu ?? '',
    images,
  };
}

async function modifierTexte(contenu) {
  const [resultat] = await pool.query(
    'UPDATE texte_accueil SET contenu = ? WHERE id = 1',
    [contenu],
  );
  if (resultat.affectedRows === 0) {
    throw new ErreurHttp(404, 'TEXTE_INTROUVABLE', "Le texte d'accueil est introuvable.");
  }
  return { texte: contenu };
}

async function modifierImage(id, url) {
  const [resultat] = await pool.query(
    'UPDATE image_carrousel SET url = ? WHERE id = ?',
    [url, id],
  );
  if (resultat.affectedRows === 0) {
    throw new ErreurHttp(404, 'IMAGE_INCONNUE', `Aucune image avec l'id ${id}.`);
  }

  const [lignes] = await pool.query(
    'SELECT id, url, titre, ordre FROM image_carrousel WHERE id = ?',
    [id],
  );
  return lignes[0];
}

module.exports = { lireAccueil, modifierTexte, modifierImage };
