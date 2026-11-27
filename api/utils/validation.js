// Validation des paramètres du lot 4. Tout arrive en TEXTE dans req.query :
// on vérifie et on convertit ici (côté contrôleur), jamais dans le service.
// Chaque fonction renvoie la valeur propre ou lance une ErreurHttp (codes du contrat, section 2).

const { ErreurHttp } = require('./erreurs');
const { SOURCES, VARIABLES_METEO, SAISONS, PAGINATION } = require('../config/listes-blanches');

const p2 = (n) => String(n).padStart(2, '0');
const estTexte = (x) => typeof x === 'string'; // ?a=1&a=2 donne un tableau : refusé

// --- Source (chemin) -> 404 si inconnue
function validerSource(source) {
  if (!estTexte(source) || !Object.hasOwn(SOURCES, source)) {
    throw new ErreurHttp(404, 'SOURCE_INCONNUE', `La source « ${source} » n'existe pas.`);
  }
  return source;
}

// --- Champ (query, obligatoire) -> 400
function validerChamp(source, champ) {
  if (!estTexte(champ) || !SOURCES[source].champs.includes(champ)) {
    throw new ErreurHttp(400, 'CHAMP_INVALIDE', `Le champ « ${champ ?? ''} » n'existe pas dans la source ${source}.`);
  }
  return champ;
}

// --- Variable météo (query, obligatoire) -> 400
function validerVariableMeteo(variable) {
  if (!estTexte(variable) || !VARIABLES_METEO.includes(variable)) {
    throw new ErreurHttp(400, 'VARIABLE_METEO_INVALIDE',
      `La variable météo « ${variable ?? ''} » n'est pas autorisée. Valeurs possibles : ${VARIABLES_METEO.join(', ')}.`);
  }
  return variable;
}

// --- Ville : le contrôleur fournit la liste des villes connues (lue en base par le service)
// enChemin = true  -> ville du chemin : 404 (la ressource n'existe pas)
// enChemin = false -> ville en query  : 400 (filtre invalide)
function validerVille(ville, villesConnues, enChemin = false) {
  if (!estTexte(ville) || !villesConnues.includes(ville)) {
    const message = `La ville « ${ville ?? ''} » n'existe pas.`;
    throw enChemin
      ? new ErreurHttp(404, 'VILLE_INCONNUE', message)
      : new ErreurHttp(400, 'VILLE_INCONNUE', message);
  }
  return ville;
}

// --- Dates : YYYY-MM ou YYYY-MM-DD ; debut=2023-01 -> 2023-01-01, fin=2023-12 -> 2023-12-31
function analyserDate(texte, nomParam, estFin) {
  const invalide = () => new ErreurHttp(400, 'PERIODE_INVALIDE',
    `Le paramètre ${nomParam} doit être une date au format AAAA-MM ou AAAA-MM-JJ.`);
  if (!estTexte(texte)) throw invalide();
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(texte);
  if (!m) throw invalide();
  const annee = Number(m[1]);
  const mois = Number(m[2]);
  if (mois < 1 || mois > 12) throw invalide();
  const dernierJour = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  let jour;
  if (m[3] === undefined) {
    jour = estFin ? dernierJour : 1;
  } else {
    jour = Number(m[3]);
    if (jour < 1 || jour > dernierJour) throw invalide();
  }
  return `${annee}-${p2(mois)}-${p2(jour)}`;
}

// Renvoie { debut, fin } (chaque borne vaut null si absente)
function validerPeriode(debut, fin) {
  const d = debut === undefined ? null : analyserDate(debut, 'debut', false);
  const f = fin === undefined ? null : analyserDate(fin, 'fin', true);
  if (d && f && d > f) {
    throw new ErreurHttp(400, 'PERIODE_INVALIDE', 'La date de début doit être antérieure ou égale à la date de fin.');
  }
  return { debut: d, fin: f };
}

// --- Années (route correlation) : AAAA ; renvoie { anneeDebut, anneeFin } (null si absentes)
function validerAnnees(anneeDebut, anneeFin) {
  const lire = (x, nom) => {
    if (x === undefined) return null;
    if (!estTexte(x) || !/^\d{4}$/.test(x)) {
      throw new ErreurHttp(400, 'PERIODE_INVALIDE', `Le paramètre ${nom} doit être une année sur 4 chiffres.`);
    }
    return Number(x);
  };
  const d = lire(anneeDebut, 'annee_debut');
  const f = lire(anneeFin, 'annee_fin');
  if (d !== null && f !== null && d > f) {
    throw new ErreurHttp(400, 'PERIODE_INVALIDE', "annee_debut doit être inférieure ou égale à annee_fin.");
  }
  return { anneeDebut: d, anneeFin: f };
}

// --- Saison (facultative) -> { nom, mois } ou null
function validerSaison(saison) {
  if (saison === undefined) return null;
  if (!estTexte(saison) || !Object.hasOwn(SAISONS, saison)) {
    throw new ErreurHttp(400, 'SAISON_INVALIDE',
      `La saison « ${saison} » est invalide. Valeurs possibles : ${Object.keys(SAISONS).join(', ')}.`);
  }
  return { nom: saison, mois: SAISONS[saison] };
}

// --- Pagination -> { page, limite, decalage } (decalage = OFFSET pour le SQL)
function validerPagination(page, limite) {
  const lire = (x, defaut, max, nom) => {
    if (x === undefined) return defaut;
    if (!estTexte(x) || !/^\d+$/.test(x)) {
      throw new ErreurHttp(400, 'PAGINATION_INVALIDE', `Le paramètre ${nom} doit être un entier positif.`);
    }
    const n = Number(x);
    if (n < 1 || n > max) {
      throw new ErreurHttp(400, 'PAGINATION_INVALIDE', `Le paramètre ${nom} doit être compris entre 1 et ${max}.`);
    }
    return n;
  };
  const p = lire(page, PAGINATION.pageDefaut, Number.MAX_SAFE_INTEGER, 'page');
  const l = lire(limite, PAGINATION.limiteDefaut, PAGINATION.limiteMax, 'limite');
  return { page: p, limite: l, decalage: (p - 1) * l };
}

module.exports = {
  validerSource, validerChamp, validerVariableMeteo, validerVille,
  validerPeriode, validerAnnees, validerSaison, validerPagination,
};
