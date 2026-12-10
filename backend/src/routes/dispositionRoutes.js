const express = require('express');
const router = express.Router();
const dispositionController = require('../controllers/dispositionController');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, dispositionController.getDispositions);
router.post('/', authenticate, dispositionController.submitDisposition);

module.exports = router;
