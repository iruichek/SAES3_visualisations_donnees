// Routes de la page d'accueil : GET public, PUT protégés par verifierSession.
const express = require('express');
const controleur = require('../controllers/accueil.controller');

const routerPublic = express.Router();
routerPublic.get('/accueil', controleur.lire);

const routerPrive = express.Router();
routerPrive.put('/accueil/texte', controleur.modifierTexte);
routerPrive.put('/accueil/carrousel/:id', controleur.modifierImage);

module.exports = { routerPublic, routerPrive };
