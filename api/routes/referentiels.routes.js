// Routeur « référentiels » : choisir quoi analyser. Monté sur /api dans app.js.
const express = require('express');
const c = require('../controllers/referentiels.controller');

const router = express.Router();

router.get('/villes', c.listerVilles);   // US-32
router.get('/sources', c.listerSources); // US-31

module.exports = router;
