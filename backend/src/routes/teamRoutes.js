const express = require('express');
const router = express.Router();
const teamController = require('../controllers/teamController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticate, teamController.getTeams);
router.post('/', authenticate, authorizeRoles('super_admin', 'branch_admin'), teamController.createTeam);
router.put('/:id', authenticate, authorizeRoles('super_admin', 'branch_admin'), teamController.updateTeam);

module.exports = router;
