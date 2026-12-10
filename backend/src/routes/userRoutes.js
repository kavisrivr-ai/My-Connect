const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticate, authorizeRoles('super_admin', 'branch_admin', 'team_leader'), userController.getUsers);
router.patch('/:id/permissions', authenticate, authorizeRoles('super_admin'), userController.updatePermissions);

module.exports = router;
