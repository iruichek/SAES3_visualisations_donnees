-- C03 : Comptes de test dans la base (rejouable sans doublon).
-- Mêmes logins et hash bcrypt que front/src/data/comptes-demo.json.
-- À exécuter après sql/create.sql :
--   mysql -u ... -p < sql/02_comptes_test.sql

USE sae_tgv_meteo;

INSERT IGNORE INTO utilisateur (login, mot_de_passe_hash, role) VALUES
  ('admin', '$2b$10$OhNBR2cxaV7sjgIneKVrxOSmL2f7QMK3nuV5HjqtlQ8ifIAOODUXe', 'admin'),
  ('user1', '$2b$10$Ki2Hm/SS8yVug6yOC62FY.L9yT87DW.ViOP7RPJJd4bpYjENWdk3m', 'user'),
  ('user2', '$2b$10$ye8Hn3yokI6YrxVLrcoY5uK9gH642g8GxtQsYpMTqmqH1BvlIncK.', 'user');
