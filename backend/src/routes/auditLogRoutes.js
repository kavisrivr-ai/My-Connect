const express = require('express');
const router = express.Router();
const auditLogController = require('../controllers/auditLogController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticate, authorizeRoles('super_admin', 'branch_admin', 'team_leader'), auditLogController.getAuditLogs);

module.exports = router;
