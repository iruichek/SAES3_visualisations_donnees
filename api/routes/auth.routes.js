// Routes publiques d'authentification (montées avant verifierSession).
const express = require('express');
const controleur = require('../controllers/auth.controller');

const router = express.Router();

router.post('/login', controleur.login);
router.post('/register', controleur.register);

module.exports = router;
