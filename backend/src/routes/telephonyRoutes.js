const express = require('express');
const router = express.Router();
const telephonyController = require('../controllers/telephonyController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticate, telephonyController.getTelephonyConfig);
router.put('/', authenticate, authorizeRoles('super_admin'), telephonyController.updateTelephonyConfig);

module.exports = router;
