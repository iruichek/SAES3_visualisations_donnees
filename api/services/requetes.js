// =====================================================================
// requetes.js : les requêtes SQL du lot 4
// =====================================================================
// Ce fichier prépare les requêtes MySQL pour mes 6 routes. Il est écrit d'après
// le schéma du lot 2 (sql/01_donnees_tgv_meteo.sql) : tables ville, gare, tgv,
// meteo_mensuelle, et la vue v_tgv_meteo.
//
// Il n'est PAS encore utilisé par les services : ils renvoient toujours les
// réponses fixes de donnees-fixes.js. On le branchera quand l'import MySQL sera fini.
//
// Comment ça marchera plus tard (exemple pour les villes) :
//
//   const { sqlVilles, formaterVilles } = require('./requetes');
//   const { sql, params } = sqlVilles();
//   const [lignes] = await pool.query(sql, params);   // pool = connexion MySQL du lot 3
//   return formaterVilles(lignes);
//
// Ce fichier ne se connecte jamais à la base. Chaque fonction sql... renvoie
// { sql, params } : le texte de la requête, et les valeurs à mettre à la place des "?".
//
// À propos de pool.query : il faut bien utiliser query (pas execute), parce que
// LIMIT et OFFSET avec des nombres posent problème avec execute dans mysql2.
//
// Les noms de colonnes viennent de mes listes autorisées (config/listes-blanches.js).
// =====================================================================

const { SOURCES, VARIABLES_METEO } = require('../config/listes-blanches');

// ---------------------------------------------------------------------
// 1. Sécurité : jamais de texte de l'utilisateur directement dans le SQL
// ---------------------------------------------------------------------
// Les valeurs (ville, dates...) passent par des "?" : MySQL les traite comme des
// valeurs et pas comme du code, donc l'injection SQL est impossible.
//
// Par contre, un nom de colonne ne peut PAS être remplacé par un "?". Pour les
// champs et les variables météo, on les écrit donc directement dans la requête,
// mais seulement après avoir vérifié qu'ils sont dans la liste autorisée.
// Les contrôleurs l'ont déjà vérifié. Ces fonctions le revérifient au cas où.

function verifierSourceEtChamp(source, champ) {
  if (!Object.hasOwn(SOURCES, source)) throw new Error(`Source non autorisée : ${source}`);
  if (!SOURCES[source].champs.includes(champ)) throw new Error(`Champ non autorisé : ${champ}`);
}

function verifierVariableMeteo(variable) {
  if (!VARIABLES_METEO.includes(variable)) throw new Error(`Variable météo non autorisée : ${variable}`);
}

// ---------------------------------------------------------------------
// 2. Comment lire chaque source (tgv ou meteo_mensuelle)
// ---------------------------------------------------------------------
// Pour les routes enregistrements et statistiques, la requête est presque la même
// pour les deux sources. Seuls changent : les tables lues, la colonne de date, le
// calcul de la valeur et le "contexte" affiché.

const DEFINITIONS = {
  // tgv : une ligne par liaison (gare de départ -> gare d'arrivée) et par mois.
  // La table tgv n'a pas de colonne "ville" : on la retrouve en passant par la gare de départ.
  // JOIN ville (et pas LEFT JOIN) : on enlève les gares sans ville (gares étrangères),
  // comme prévu dans le contrat.
  tgv: {
    from: `FROM tgv t
           JOIN gare gd ON gd.id = t.gare_depart_id
           JOIN gare ga ON ga.id = t.gare_arrivee_id
           JOIN ville v ON v.id = gd.ville_id`,
    colonneMois: 't.mois',
    contexte: "CONCAT(gd.nom, ' → ', ga.nom, ' (', t.service, ')')",
    ordre: 't.mois, contexte, t.id',
    // taux_retard n'est pas une colonne : on le calcule comme la vue de Rachida.
    // NULLIF(..., 0) donne NULL quand il n'y a aucun train prévu, au lieu d'une
    // division par zéro. Ces lignes-là sont ensuite écartées (voir "IS NOT NULL" plus bas).
    // Le "* 1.0E0" force un calcul en nombre décimal flottant. Sans lui, MySQL divise deux
    // entiers et arrondit le résultat à 4 décimales : des valeurs différentes deviennent
    // égales, et le mode et l'écart-type sont faussés (repéré en testant sur Lyon 2023).
    expression: (champ) => (champ === 'taux_retard'
      ? '(t.nb_train_retard_arrivee * 1.0E0) / NULLIF(t.nb_train_prevu, 0)'
      : `t.${champ}`),
  },
  // meteo_mensuelle : une ligne par ville et par mois. Pas de "contexte" pour la météo.
  meteo_mensuelle: {
    from: `FROM meteo_mensuelle m
           JOIN ville v ON v.id = m.ville_id`,
    colonneMois: 'm.mois',
    contexte: 'NULL',
    ordre: 'm.mois, v.nom',
    expression: (champ) => `m.${champ}`,
  },
};

// Construit la partie FROM + WHERE commune à enregistrements, total et statistiques.
// - "valeur IS NOT NULL" : les valeurs vides sont ignorées. Comme ça, "total" de la
//   route enregistrements est égal à "effectif" de la route statistiques.
// - La colonne mois contient le 1er jour du mois : debut=2023-01 devient '2023-01-01'
//   et fin=2023-12 devient '2023-12-31' (c'est validerPeriode qui fait cette conversion).
//   Attention : un debut en milieu de mois (ex. 2023-03-15) exclut mars, car mars est
//   enregistré au 1er mars.
function construireFiltres({ source, champ, ville, periode }) {
  verifierSourceEtChamp(source, champ);
  const def = DEFINITIONS[source];
  const expression = def.expression(champ);

  const conditions = [`${expression} IS NOT NULL`];
  const params = [];
  if (ville) {
    conditions.push('v.nom = ?');
    params.push(ville);
  }
  if (periode && periode.debut) {
    conditions.push(`${def.colonneMois} >= ?`);
    params.push(periode.debut);
  }
  if (periode && periode.fin) {
    conditions.push(`${def.colonneMois} <= ?`);
    params.push(periode.fin);
  }
  return { def, expression, where: conditions.join(' AND '), params };
}

// ---------------------------------------------------------------------
// 3. Les requêtes, une par besoin
// ---------------------------------------------------------------------

// GET /api/villes : la liste des villes pour le filtre
function sqlVilles() {
  return { sql: 'SELECT nom FROM ville ORDER BY nom', params: [] };
}

// GET /api/sources : première et dernière date de chaque source (format AAAA-MM)
// Les champs de chaque source viennent de listes-blanches.js, pas de la base.
function sqlPeriodeSource(source) {
  if (!Object.hasOwn(SOURCES, source)) throw new Error(`Source non autorisée : ${source}`);
  const table = source === 'tgv' ? 'tgv' : 'meteo_mensuelle';
  return {
    sql: `SELECT DATE_FORMAT(MIN(mois), '%Y-%m') AS debut,
                 DATE_FORMAT(MAX(mois), '%Y-%m') AS fin
          FROM ${table}`,
    params: [],
  };
}

// GET /api/sources/:source/enregistrements : une page de valeurs
// limite et decalage viennent de validerPagination (decalage = (page - 1) * limite)
function sqlEnregistrements({ source, champ, ville, periode, limite, decalage }) {
  const { def, expression, where, params } = construireFiltres({ source, champ, ville, periode });
  return {
    sql: `SELECT v.nom AS ville,
                 DATE_FORMAT(${def.colonneMois}, '%Y-%m-%d') AS date,
                 ${expression} AS valeur,
                 ${def.contexte} AS contexte
          ${def.from}
          WHERE ${where}
          ORDER BY ${def.ordre}
          LIMIT ? OFFSET ?`,
    params: [...params, limite, decalage],
  };
}

// Même filtre mais on compte : donne "total" (pour calculer le nombre de pages)
function sqlCompterEnregistrements({ source, champ, ville, periode }) {
  const { def, where, params } = construireFiltres({ source, champ, ville, periode });
  return { sql: `SELECT COUNT(*) AS total ${def.from} WHERE ${where}`, params };
}

// GET /api/sources/:source/statistiques : on récupère toutes les valeurs (sans
// pagination) et c'est utils/statistiques.js qui calcule la moyenne, la médiane, etc.
// Le calcul est déjà testé, et la médiane et le mode sont compliqués à faire en SQL.
function sqlValeursPourStatistiques({ source, champ, ville, periode }) {
  const { def, expression, where, params } = construireFiltres({ source, champ, ville, periode });
  return { sql: `SELECT ${expression} AS valeur ${def.from} WHERE ${where}`, params };
}

// GET /api/villes/:ville/evolution : une ligne par mois pour une ville
// On utilise la vue v_tgv_meteo, qui contient déjà le croisement TGV + météo.
// Plusieurs liaisons partent de la même ville : on additionne leurs trains
// (SUM). Le taux de retard du mois sera donc "somme des retards / somme des
// trains prévus", et pas la moyenne des taux de chaque liaison.
// La météo est la même pour toutes les liaisons d'une ville pendant un mois :
// MAX() sert seulement à récupérer cette valeur unique.
// HAVING enlève les mois inutilisables : aucun train prévu, retards inconnus,
// ou pas de météo (contrat : "un mois sans donnée n'apparaît pas").
function sqlEvolution({ ville, variableMeteo, periode }) {
  verifierVariableMeteo(variableMeteo);
  const conditions = ['ville_depart = ?'];
  const params = [ville];
  if (periode && periode.debut) {
    conditions.push('mois >= ?');
    params.push(periode.debut);
  }
  if (periode && periode.fin) {
    conditions.push('mois <= ?');
    params.push(periode.fin);
  }
  return {
    sql: `SELECT DATE_FORMAT(mois, '%Y-%m') AS mois,
                 SUM(nb_train_prevu) AS nb_train_prevu,
                 SUM(nb_train_retard_arrivee) AS nb_train_retard_arrivee,
                 SUM(nb_annulation) AS nb_annulation,
                 MAX(${variableMeteo}) AS valeur_meteo
          FROM v_tgv_meteo
          WHERE ${conditions.join(' AND ')}
          GROUP BY mois
          HAVING SUM(nb_train_prevu) > 0
             AND SUM(nb_train_retard_arrivee) IS NOT NULL
             AND MAX(${variableMeteo}) IS NOT NULL
          ORDER BY mois`,
    params,
  };
}

// GET /api/analyses/correlation : un point par ville et par mois
// Même principe que l'évolution, mais on regroupe par (ville, mois).
// - ville_depart IS NOT NULL : on enlève les gares étrangères.
// - saison : liste de numéros de mois (hiver = 12, 1, 2). Un "?" par mois.
// - annees : on compare l'année civile du mois (décembre 2023 compte pour 2023).
// Pas de pagination : le front a besoin de TOUS les points pour tracer la droite.
function sqlCorrelation({ variableMeteo, ville, saison, anneeDebut, anneeFin }) {
  verifierVariableMeteo(variableMeteo);
  const conditions = ['ville_depart IS NOT NULL'];
  const params = [];
  if (ville) {
    conditions.push('ville_depart = ?');
    params.push(ville);
  }
  if (saison) {
    conditions.push(`MONTH(mois) IN (${saison.mois.map(() => '?').join(', ')})`);
    params.push(...saison.mois);
  }
  if (anneeDebut !== null && anneeDebut !== undefined) {
    conditions.push('YEAR(mois) >= ?');
    params.push(anneeDebut);
  }
  if (anneeFin !== null && anneeFin !== undefined) {
    conditions.push('YEAR(mois) <= ?');
    params.push(anneeFin);
  }
  return {
    sql: `SELECT ville_depart AS ville,
                 DATE_FORMAT(mois, '%Y-%m') AS mois,
                 MAX(${variableMeteo}) AS valeur_meteo,
                 SUM(nb_train_retard_arrivee) AS nb_train_retard_arrivee,
                 SUM(nb_train_prevu) AS nb_train_prevu
          FROM v_tgv_meteo
          WHERE ${conditions.join(' AND ')}
          GROUP BY ville_depart, mois
          HAVING SUM(nb_train_prevu) > 0
             AND SUM(nb_train_retard_arrivee) IS NOT NULL
             AND MAX(${variableMeteo}) IS NOT NULL
          ORDER BY mois, ville_depart`,
    params,
  };
}

// ---------------------------------------------------------------------
// 4. Transformer les lignes de MySQL en JSON du contrat
// ---------------------------------------------------------------------
// MySQL renvoie les SUM() et les décimaux sous forme de texte ("2115") :
// on les convertit en vrais nombres avec Number(), puis on arrondit à 4 décimales.

const arrondir = (x) => Math.round(Number(x) * 1e4) / 1e4;

function formaterVilles(lignes) {
  return lignes.map((l) => ({ nom: l.nom }));
}

function formaterEnregistrements(lignes) {
  return lignes.map((l) => ({
    ville: l.ville,
    date: l.date,
    valeur: arrondir(l.valeur),
    contexte: l.contexte ?? null,
  }));
}

// Pour les statistiques : juste les nombres (les arrondis se font à la fin, dans calculerStatistiques)
function formaterValeurs(lignes) {
  return lignes.map((l) => Number(l.valeur));
}

function formaterEvolution(lignes, variableMeteo) {
  return lignes.map((l) => ({
    mois: l.mois,
    taux_retard: arrondir(Number(l.nb_train_retard_arrivee) / Number(l.nb_train_prevu)),
    nb_train_prevu: Number(l.nb_train_prevu),
    nb_train_retard_arrivee: Number(l.nb_train_retard_arrivee),
    nb_annulation: Number(l.nb_annulation),
    meteo: { variable: variableMeteo, valeur: arrondir(l.valeur_meteo) },
  }));
}

function formaterCorrelation(lignes) {
  return lignes.map((l) => ({
    ville: l.ville,
    mois: l.mois,
    valeur_meteo: arrondir(l.valeur_meteo),
    taux_retard: arrondir(Number(l.nb_train_retard_arrivee) / Number(l.nb_train_prevu)),
    nb_train_prevu: Number(l.nb_train_prevu),
  }));
}

module.exports = {
  sqlVilles, sqlPeriodeSource, sqlEnregistrements, sqlCompterEnregistrements,
  sqlValeursPourStatistiques, sqlEvolution, sqlCorrelation,
  formaterVilles, formaterEnregistrements, formaterValeurs, formaterEvolution, formaterCorrelation,
};
