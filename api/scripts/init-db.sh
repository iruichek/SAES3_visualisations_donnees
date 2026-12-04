#!/usr/bin/env bash
#
# Crée la base et l'utilisateur MySQL de l'API à partir de api/.env.
# À lancer une seule fois (ou après modification des identifiants) :
#
#   bash api/scripts/init-db.sh
#
# Le script utilise `sudo mysql` : l'administrateur MySQL local est joignable
# via l'authentification système (auth_socket) et sudo peut demander le mot de
# passe de session.

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
env_file="$script_dir/../.env"

if [[ ! -f "$env_file" ]]; then
  echo "Fichier $env_file introuvable." >&2
  echo "Copie d'abord api/.env.example vers api/.env, puis renseigne les valeurs." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$env_file"
set +a

db_name="${DB_NAME:-sae_tgv_meteo}"
db_user="${DB_USER:-sae_app}"
db_password="${DB_PASSWORD:-}"

if [[ ! "$db_name" =~ ^[A-Za-z0-9_]+$ ]] || [[ ! "$db_user" =~ ^[A-Za-z0-9_]+$ ]]; then
  echo "DB_NAME et DB_USER ne doivent contenir que des lettres, chiffres et underscores." >&2
  exit 1
fi

if [[ -z "$db_password" ]]; then
  echo "DB_PASSWORD est vide dans $env_file." >&2
  exit 1
fi

if ! command -v mysql >/dev/null 2>&1; then
  echo "Client mysql introuvable. Installe MySQL avant de relancer ce script." >&2
  exit 1
fi

echo "Création de la base « $db_name » et de l'utilisateur « $db_user »…"

# L'utilisateur est créé pour localhost et 127.0.0.1 : MySQL les traite comme
# deux hôtes distincts, et Node se connecte en TCP sur 127.0.0.1.
sudo mysql <<SQL
CREATE DATABASE IF NOT EXISTS \`$db_name\`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$db_user'@'localhost' IDENTIFIED BY '$db_password';
CREATE USER IF NOT EXISTS '$db_user'@'127.0.0.1' IDENTIFIED BY '$db_password';
ALTER USER '$db_user'@'localhost' IDENTIFIED BY '$db_password';
ALTER USER '$db_user'@'127.0.0.1' IDENTIFIED BY '$db_password';
GRANT ALL PRIVILEGES ON \`$db_name\`.* TO '$db_user'@'localhost';
GRANT ALL PRIVILEGES ON \`$db_name\`.* TO '$db_user'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL

echo "Terminé : base « $db_name » et utilisateur « $db_user » prêts."
