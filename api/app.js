// Application Express : images statiques, Swagger UI, routes publiques, routes protégées, erreurs.
// server.js fait `require('./app')` et écoute le port ; les tests peuvent faire pareil.
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');

const env = require('./config/env');
const { spec } = require('./config/swagger');
const { verifierSession } = require('./middlewares/session');
const { routeInconnue } = require('./middlewares/erreurs');
const auth = require('./routes/auth.routes');
const admin = require('./routes/admin.routes');
const accueil = require('./routes/accueil.routes');
const referentiels = require('./routes/referentiels.routes');
const analyses = require('./routes/analyses.routes');
const { gestionnaireErreurs } = require('./utils/erreurs');

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(morgan('dev'));
app.use(express.json());

// Images des graphiques de la page d'accueil (publiques, avant verifierSession).
app.use('/graphiques', express.static(path.join(__dirname, 'public', 'graphiques')));

// Swagger UI : spécification fusionnée de toutes les familles de routes, sans session.
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec));

// Routes publiques (avant verifierSession).
app.use('/api/auth', auth);
app.use('/api', accueil.routerPublic);

// Toutes les autres routes /api demandent le paramètre `session` (voir middlewares/session.js).
app.use('/api', verifierSession, accueil.routerPrive, admin, referentiels, analyses);

// Route inconnue, puis le gestionnaire d'erreurs : toujours en dernier (4 paramètres).
app.use(routeInconnue);
app.use(gestionnaireErreurs);

module.exports = app;
