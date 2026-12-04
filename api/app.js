// Application Express : Swagger UI, routeurs du lot 4, puis gestion des erreurs.
// server.js fait `require('./app')` et écoute le port ; les tests peuvent faire pareil.
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');

const env = require('./config/env');
const { spec } = require('./config/swagger');
const { verifierSession } = require('./middlewares/session');
const { routeInconnue } = require('./middlewares/erreurs');
const referentiels = require('./routes/referentiels.routes');
const analyses = require('./routes/analyses.routes');
const { gestionnaireErreurs } = require('./utils/erreurs');

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(morgan('dev'));

// Swagger UI : la spec du lot 4 (api/openapi/swagger-analyses.yaml), sans session.
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec));

// Toutes les routes /api demandent le paramètre `session` (voir middlewares/session.js).
app.use('/api', verifierSession, referentiels, analyses);

// Route inconnue, puis le gestionnaire d'erreurs : toujours en dernier (4 paramètres).
app.use(routeInconnue);
app.use(gestionnaireErreurs);

module.exports = app;
