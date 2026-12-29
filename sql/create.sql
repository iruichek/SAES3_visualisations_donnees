DROP DATABASE IF EXISTS sae_tgv_meteo;
CREATE DATABASE sae_tgv_meteo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sae_tgv_meteo;

-- Villes françaises desservies, avec coordonnées GPS (pour la météo)
CREATE TABLE ville (
                       id         INT AUTO_INCREMENT PRIMARY KEY,
                       nom        VARCHAR(60)  NOT NULL UNIQUE,
                       latitude   DECIMAL(8,5) NOT NULL,
                       longitude  DECIMAL(8,5) NOT NULL
);

-- Gares du jeu SNCF ; ville_id est NULL pour les gares étrangères
CREATE TABLE gare (
                      id        INT AUTO_INCREMENT PRIMARY KEY,
                      nom       VARCHAR(60) NOT NULL UNIQUE,
                      ville_id  INT NULL,
                      CONSTRAINT fk_gare_ville FOREIGN KEY (ville_id) REFERENCES ville(id)
);

-- Régularité mensuelle d'une liaison (une ligne = un mois + un service + gare de départ + gare d'arrivée)
CREATE TABLE tgv (
                     id                                    INT AUTO_INCREMENT PRIMARY KEY,
                     mois                                  DATE NOT NULL,
                     service                               ENUM('NATIONAL','INTERNATIONAL') NOT NULL,
                     gare_depart_id                        INT NOT NULL,
                     gare_arrivee_id                       INT NOT NULL,
                     duree_moyenne                         INT NULL,
                     nb_train_prevu                        INT NOT NULL,
                     nb_annulation                         INT NOT NULL,
                     nb_train_depart_retard                INT NULL,
                     retard_moyen_depart                   DOUBLE NULL,
                     retard_moyen_tous_trains_depart       DOUBLE NULL,
                     nb_train_retard_arrivee               INT NULL,
                     retard_moyen_arrivee                  DOUBLE NULL,
                     retard_moyen_tous_trains_arrivee      DOUBLE NULL,
                     commentaires_retard_arrivee           TEXT NULL,
                     nb_train_retard_sup_15                INT NULL,
                     retard_moyen_trains_retard_sup15      DOUBLE NULL,
                     nb_train_retard_sup_30                INT NULL,
                     nb_train_retard_sup_60                INT NULL,
                     prct_cause_externe                    DOUBLE NULL,
                     prct_cause_infra                      DOUBLE NULL,
                     prct_cause_gestion_trafic             DOUBLE NULL,
                     prct_cause_materiel_roulant           DOUBLE NULL,
                     prct_cause_gestion_gare               DOUBLE NULL,
                     prct_cause_prise_en_charge_voyageurs  DOUBLE NULL,
                     prevu_nul                             TINYINT(1) NOT NULL,
                     UNIQUE KEY uq_tgv (mois, service, gare_depart_id, gare_arrivee_id),
                     INDEX idx_tgv_depart_mois (gare_depart_id, mois),
                     CONSTRAINT fk_tgv_depart  FOREIGN KEY (gare_depart_id)  REFERENCES gare(id),
                     CONSTRAINT fk_tgv_arrivee FOREIGN KEY (gare_arrivee_id) REFERENCES gare(id),
                     CONSTRAINT ck_tgv_compteurs CHECK (nb_train_prevu >= 0 AND nb_annulation >= 0
                         AND nb_train_retard_arrivee >= 0 AND nb_train_retard_sup_15 >= 0
                         AND nb_train_retard_sup_30 >= 0 AND nb_train_retard_sup_60 >= 0),
                     CONSTRAINT ck_tgv_retards_prevus CHECK (prevu_nul = 1
                         OR (nb_train_retard_arrivee <= nb_train_prevu AND nb_annulation <= nb_train_prevu)),
                     CONSTRAINT ck_tgv_causes CHECK (
                         prct_cause_externe BETWEEN 0 AND 100 AND prct_cause_infra BETWEEN 0 AND 100
                             AND prct_cause_gestion_trafic BETWEEN 0 AND 100
                             AND prct_cause_materiel_roulant BETWEEN 0 AND 100
                             AND prct_cause_gestion_gare BETWEEN 0 AND 100
                             AND prct_cause_prise_en_charge_voyageurs BETWEEN 0 AND 100)
);

-- Météo agrégée par ville et par mois
CREATE TABLE meteo_mensuelle (
                                 id                      INT AUTO_INCREMENT PRIMARY KEY,
                                 ville_id                INT NOT NULL,
                                 mois                    DATE NOT NULL,
                                 precip_cumul_mm         DOUBLE NULL,
                                 pluie_cumul_mm          DOUBLE NULL,
                                 temp_moy_c              DOUBLE NULL,
                                 rafale_max_kmh          DOUBLE NULL,
                                 nb_jours_gel            INT NULL,
                                 nb_jours_canicule       INT NULL,
                                 nb_jours_forte_pluie    INT NULL,
                                 nb_jours_vent_fort      INT NULL,
                                 nb_jours_neige          INT NULL,
                                 nb_jours_mesures        INT NULL,
                                 nb_jours_neige_marquee  INT NULL,
                                 mois_complet            TINYINT(1) NOT NULL,
                                 UNIQUE KEY uq_meteo (ville_id, mois),
                                 CONSTRAINT fk_meteo_ville FOREIGN KEY (ville_id) REFERENCES ville(id),
                                 CONSTRAINT ck_meteo_precip CHECK (precip_cumul_mm >= 0 AND pluie_cumul_mm >= 0),
                                 CONSTRAINT ck_meteo_jours CHECK (
                                     nb_jours_gel BETWEEN 0 AND 31 AND nb_jours_canicule BETWEEN 0 AND 31
                                         AND nb_jours_forte_pluie BETWEEN 0 AND 31 AND nb_jours_vent_fort BETWEEN 0 AND 31
                                         AND nb_jours_neige BETWEEN 0 AND 31 AND nb_jours_mesures BETWEEN 0 AND 31
                                         AND nb_jours_neige_marquee BETWEEN 0 AND 31)
);

-- Comptes utilisateurs (mot de passe stocké haché, jamais en clair)
CREATE TABLE utilisateur (
                             id                 INT AUTO_INCREMENT PRIMARY KEY,
                             login              VARCHAR(50)  NOT NULL UNIQUE,
                             mot_de_passe_hash  VARCHAR(255) NOT NULL,
                             role               ENUM('user','admin') NOT NULL DEFAULT 'user',
                             date_creation      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Texte de présentation de la page d'accueil (une seule ligne, modifiable par l'admin)
CREATE TABLE texte_accueil (
                               id       INT PRIMARY KEY,
                               contenu  TEXT NOT NULL
);

-- Images du carrousel de la page d'accueil, affichées dans l'ordre
CREATE TABLE image_carrousel (
                                 id     INT AUTO_INCREMENT PRIMARY KEY,
                                 url    VARCHAR(255) NOT NULL,
                                 titre  VARCHAR(120) NOT NULL,
                                 ordre  INT NOT NULL DEFAULT 0
);

-- Contenu initial de la page d'accueil
INSERT INTO texte_accueil (id, contenu) VALUES
    (1, 'Ce site croise la régularité mensuelle des TGV (SNCF Open Data) avec la météo historique (Open-Meteo) pour étudier si le temps qu''il fait influence les retards.');

INSERT INTO image_carrousel (url, titre, ordre) VALUES
                                                    ('/graphiques/causes_retards.png',     'Pourquoi les TGV sont-ils en retard ?',     1),
                                                    ('/graphiques/evolution_retards.png',  'La ponctualité des TGV s''améliore-t-elle ?', 2),
                                                    ('/graphiques/retards_selon_pluie.png','La pluie fait-elle vraiment des retards ?', 3);

-- Vue TGV + météo de la ville de départ (colonnes d'origine) et de la ville d'arrivée (colonnes *_arrivee)
CREATE VIEW v_tgv_meteo AS
SELECT
    t.id,
    t.mois,
    t.service,
    gd.nom  AS gare_depart,
    ga.nom  AS gare_arrivee,
    v.nom   AS ville_depart,
    t.duree_moyenne,
    t.nb_train_prevu,
    t.nb_annulation,
    t.nb_train_retard_arrivee,
    t.retard_moyen_arrivee,
    t.retard_moyen_tous_trains_arrivee,
    t.nb_train_retard_sup_15,
    t.nb_train_retard_sup_60,
    t.prevu_nul,
    t.nb_train_retard_arrivee / NULLIF(t.nb_train_prevu, 0)  AS taux_retard,
    t.nb_annulation           / NULLIF(t.nb_train_prevu, 0)  AS taux_annulation,
    m.precip_cumul_mm,
    m.pluie_cumul_mm,
    m.temp_moy_c,
    m.rafale_max_kmh,
    m.nb_jours_gel,
    m.nb_jours_canicule,
    m.nb_jours_forte_pluie,
    m.nb_jours_vent_fort,
    m.nb_jours_neige,
    m.mois_complet,
    va.nom  AS ville_arrivee,
    ma.precip_cumul_mm      AS precip_cumul_mm_arrivee,
    ma.temp_moy_c           AS temp_moy_c_arrivee,
    ma.rafale_max_kmh       AS rafale_max_kmh_arrivee,
    ma.nb_jours_gel         AS nb_jours_gel_arrivee,
    ma.nb_jours_neige       AS nb_jours_neige_arrivee,
    ma.nb_jours_forte_pluie AS nb_jours_forte_pluie_arrivee,
    ma.nb_jours_vent_fort   AS nb_jours_vent_fort_arrivee
FROM tgv t
         JOIN gare gd                ON gd.id = t.gare_depart_id
         JOIN gare ga                ON ga.id = t.gare_arrivee_id
         LEFT JOIN ville v           ON v.id  = gd.ville_id
         LEFT JOIN ville va          ON va.id = ga.ville_id
         LEFT JOIN meteo_mensuelle m  ON m.ville_id  = gd.ville_id AND m.mois  = t.mois
         LEFT JOIN meteo_mensuelle ma ON ma.ville_id = ga.ville_id AND ma.mois = t.mois;

SELECT COUNT(*) FROM image_carrousel;
SELECT COUNT(*) FROM v_tgv_meteo WHERE temp_moy_c_arrivee IS NOT NULL;