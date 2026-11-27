// Routeur « analyses » : explorer les données. Monté sur /api dans app.js.
const express = require('express');
const c = require('../controllers/analyses.controller');

const router = express.Router();

router.get('/sources/:source/enregistrements', c.enregistrements); // US-32, US-34
router.get('/sources/:source/statistiques', c.statistiques);       // US-33
router.get('/villes/:ville/evolution', c.evolution);               // US-36
router.get('/analyses/correlation', c.correlation);                // US-37

module.exports = router;
