const app = require('./app');
const { fermerPool, testerConnexion } = require('./config/db');
const env = require('./config/env');

async function demarrer() {
  try {
    await testerConnexion();
    console.log(
      `MySQL : connecté à ${env.db.user}@${env.db.host}:${env.db.port}/${env.db.name}`,
    );
  } catch (err) {
    console.error(`MySQL : connexion impossible (${err.code || err.message}).`);
    if (env.nodeEnv === 'production') {
      process.exit(1);
    }
    console.error(
      'Démarrage en développement malgré tout : les routes de données échoueront tant que la base sera inaccessible.',
    );
  }

  const serveur = app.listen(env.port, () => {
    console.log(`API : http://localhost:${env.port}`);
    console.log(`Swagger UI : http://localhost:${env.port}/api-docs`);
  });

  const arreter = (signal) => {
    console.log(`\n${signal} reçu, arrêt en cours…`);
    serveur.close(async () => {
      try {
        await fermerPool();
      } finally {
        process.exit(0);
      }
    });
  };

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => arreter(signal));
  }
}

demarrer();
