// Routes d'administration des utilisateurs (protégées par verifierSession).
const express = require('express');
const controleur = require('../controllers/admin.controller');

const router = express.Router();

router.get('/admin/utilisateurs', controleur.lister);
router.delete('/admin/utilisateurs/:id', controleur.supprimer);

module.exports = router;
