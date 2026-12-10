const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { authenticate } = require('../middleware/auth');

router.get('/insights', authenticate, aiController.getSmartInsights);
router.post('/rescore', authenticate, aiController.rescoreAllLeads);

module.exports = router;
