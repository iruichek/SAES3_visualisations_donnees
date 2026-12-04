const mysql = require('mysql2/promise');

const env = require('./env');

/**
 * Pool de connexions MySQL partagé par tous les services.
 *
 * `dateStrings`évite les décalages de fuseau horaire sur les colonnes DATE :
 * les dates restent des chaînes `YYYY-MM-DD` / `YYYY-MM`.
 * `namedPlaceholders` permet les requêtes préparées de la forme
 * `:ville`, `:debut`, etc.
 */
const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  socketPath: env.db.socketPath,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  charset: 'utf8mb4',
  dateStrings: true,
  namedPlaceholders: true,
  waitForConnections: true,
  connectionLimit: env.db.poolSize,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

async function testerConnexion() {
  const [lignes] = await pool.query('SELECT 1 AS ok');
  return lignes[0].ok === 1;
}

async function fermerPool() {
  await pool.end();
}

module.exports = { pool, testerConnexion, fermerPool };
