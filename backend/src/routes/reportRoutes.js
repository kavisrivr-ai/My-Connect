const express = require('express');
const router = express.Router();
const reportsController = require('../controllers/reportsController');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, reportsController.getReports);

module.exports = router;
