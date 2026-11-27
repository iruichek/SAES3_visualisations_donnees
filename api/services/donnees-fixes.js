// RÉPONSES FIXES (phase « sans base de données »).
// Ces valeurs sont les exemples du contrat (docs/contrat-api-lot4.md), calculés sur les vrais CSV.
// À SUPPRIMER quand les services liront MySQL. Les filtres ne changent pas ces valeurs :
// seuls les paramètres reçus sont repris dans la réponse.

const VILLES = [
  "Aix-en-Provence",
  "Angers",
  "Angoulême",
  "Annecy",
  "Arras",
  "Avignon",
  "Bellegarde-sur-Valserine",
  "Besançon",
  "Bordeaux",
  "Brest",
  "Chambéry",
  "Dijon",
  "Douai",
  "Dunkerque",
  "Grenoble",
  "La Rochelle",
  "Laval",
  "Le Creusot",
  "Le Mans",
  "Lille",
  "Lyon",
  "Marne-la-Vallée",
  "Marseille",
  "Metz",
  "Montpellier",
  "Mulhouse",
  "Mâcon",
  "Nancy",
  "Nantes",
  "Nice",
  "Nîmes",
  "Paris",
  "Perpignan",
  "Poitiers",
  "Quimper",
  "Reims",
  "Rennes",
  "Saint-Malo",
  "Saint-Pierre-des-Corps",
  "Saint-Étienne",
  "Strasbourg",
  "Toulon",
  "Toulouse",
  "Tourcoing",
  "Tours",
  "Valence",
  "Vannes"
];

const PERIODES = {
  tgv: { debut: '2018-01', fin: '2026-09' },
  meteo_mensuelle: { debut: '2018-01', fin: '2026-09' },
};

// Lyon, taux_retard, 2023 : 72 lignes au total, 3 montrées
const ENREGISTREMENTS = {
  total: 72,
  lignes: [
  {
    "ville": "Lyon",
    "date": "2023-01-01",
    "valeur": 0.2433,
    "contexte": "LYON PART DIEU → LILLE (NATIONAL)"
  },
  {
    "ville": "Lyon",
    "date": "2023-01-01",
    "valeur": 0.2236,
    "contexte": "LYON PART DIEU → MARNE LA VALLEE (NATIONAL)"
  },
  {
    "ville": "Lyon",
    "date": "2023-01-01",
    "valeur": 0.1721,
    "contexte": "LYON PART DIEU → MARSEILLE ST CHARLES (NATIONAL)"
  }
],
};

const STATISTIQUES = {
  "effectif": 72,
  "moyenne": 0.1787,
  "mediane": 0.1874,
  "mode": null,
  "ecart_type": 0.0794,
  "min": 0.0333,
  "max": 0.3646
};

// Lyon, janvier à juin 2023 (la variable météo affichée est celle demandée, mais les valeurs sont celles de precip_cumul_mm)
const EVOLUTION = [
  {
    "mois": "2023-01",
    "taux_retard": 0.1499,
    "nb_train_prevu": 2115,
    "nb_train_retard_arrivee": 317,
    "nb_annulation": 103,
    "meteo": {
      "variable": "precip_cumul_mm",
      "valeur": 53.2
    }
  },
  {
    "mois": "2023-02",
    "taux_retard": 0.1588,
    "nb_train_prevu": 1876,
    "nb_train_retard_arrivee": 298,
    "nb_annulation": 79,
    "meteo": {
      "variable": "precip_cumul_mm",
      "valeur": 6.0
    }
  },
  {
    "mois": "2023-03",
    "taux_retard": 0.1304,
    "nb_train_prevu": 2186,
    "nb_train_retard_arrivee": 285,
    "nb_annulation": 663,
    "meteo": {
      "variable": "precip_cumul_mm",
      "valeur": 104.9
    }
  },
  {
    "mois": "2023-04",
    "taux_retard": 0.1871,
    "nb_train_prevu": 2100,
    "nb_train_retard_arrivee": 393,
    "nb_annulation": 75,
    "meteo": {
      "variable": "precip_cumul_mm",
      "valeur": 72.3
    }
  },
  {
    "mois": "2023-05",
    "taux_retard": 0.167,
    "nb_train_prevu": 2198,
    "nb_train_retard_arrivee": 367,
    "nb_annulation": 31,
    "meteo": {
      "variable": "precip_cumul_mm",
      "valeur": 94.3
    }
  },
  {
    "mois": "2023-06",
    "taux_retard": 0.2146,
    "nb_train_prevu": 2144,
    "nb_train_retard_arrivee": 460,
    "nb_annulation": 16,
    "meteo": {
      "variable": "precip_cumul_mm",
      "valeur": 86.6
    }
  }
];

// Hiver 2023-2024, toutes villes, nb_jours_vent_fort : 282 points au total, 3 montrés
const CORRELATION = {
  total: 282,
  points: [
  {
    "ville": "Aix-en-Provence",
    "mois": "2023-01",
    "valeur_meteo": 1,
    "taux_retard": 0.0924,
    "nb_train_prevu": 433
  },
  {
    "ville": "Angers",
    "mois": "2023-01",
    "valeur_meteo": 0,
    "taux_retard": 0.1016,
    "nb_train_prevu": 551
  },
  {
    "ville": "Angoulême",
    "mois": "2023-01",
    "valeur_meteo": 0,
    "taux_retard": 0.1108,
    "nb_train_prevu": 334
  }
],
};

module.exports = { VILLES, PERIODES, ENREGISTREMENTS, STATISTIQUES, EVOLUTION, CORRELATION };
