// Listes blanches du lot 4 (voir docs/contrat-api-lot4.md, sections 3 et 4).
// Les noms de tables et de colonnes ne peuvent pas passer en paramètre préparé :
// on n'accepte donc QUE les noms listés ici avant de construire une requête SQL.
// Alignée sur le schéma MySQL du lot 2 (sql/01_donnees_tgv_meteo.sql) : tables `tgv` et `meteo_mensuelle`.
// `meteo_jour` n'existe pas dans ce schéma : retirée. Les colonnes retard_moyen_trains_retard_sup15 et
// nb_train_retard_sup_30 sont « déconseillées » dans le SQL (incohérences de la source) : non proposées.

const SOURCES = {
  tgv: {
    champs: [
      'duree_moyenne', 'nb_train_prevu', 'nb_annulation', 'nb_train_depart_retard',
      'retard_moyen_depart', 'retard_moyen_tous_trains_depart', 'nb_train_retard_arrivee',
      'retard_moyen_arrivee', 'retard_moyen_tous_trains_arrivee', 'nb_train_retard_sup_15',
      'nb_train_retard_sup_60',
      'prct_cause_externe', 'prct_cause_infra', 'prct_cause_gestion_trafic',
      'prct_cause_materiel_roulant', 'prct_cause_gestion_gare',
      'prct_cause_prise_en_charge_voyageurs',
      'taux_retard', // champ calculé : nb_train_retard_arrivee / nb_train_prevu
    ],
  },
  meteo_mensuelle: {
    champs: [
      'precip_cumul_mm', 'pluie_cumul_mm', 'temp_moy_c', 'rafale_max_kmh', 'nb_jours_gel',
      'nb_jours_canicule', 'nb_jours_forte_pluie', 'nb_jours_vent_fort', 'nb_jours_neige',
      'nb_jours_neige_marquee',
    ],
  },
};

// Colonnes de meteo_mensuelle utilisables comme variable météo (routes evolution et correlation)
const VARIABLES_METEO = [
  'temp_moy_c', 'precip_cumul_mm', 'rafale_max_kmh', 'nb_jours_gel',
  'nb_jours_canicule', 'nb_jours_forte_pluie', 'nb_jours_vent_fort', 'nb_jours_neige',
];

// Saison -> numéros de mois (décembre est rattaché à l'hiver de l'année civile du mois)
const SAISONS = {
  hiver: [12, 1, 2],
  printemps: [3, 4, 5],
  ete: [6, 7, 8],
  automne: [9, 10, 11],
};

const PAGINATION = { pageDefaut: 1, limiteDefaut: 1000, limiteMax: 20000 };

module.exports = { SOURCES, VARIABLES_METEO, SAISONS, PAGINATION };
