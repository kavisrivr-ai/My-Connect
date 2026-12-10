const express = require('express');
const router = express.Router();
const employeeController = require('../controllers/employeeController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticate, authorizeRoles('super_admin', 'branch_admin', 'team_leader'), employeeController.getEmployees);
router.post('/', authenticate, authorizeRoles('super_admin', 'branch_admin'), employeeController.createEmployee);
router.put('/:id', authenticate, authorizeRoles('super_admin', 'branch_admin'), employeeController.updateEmployee);
router.patch('/:id/toggle-status', authenticate, authorizeRoles('super_admin', 'branch_admin'), employeeController.toggleEmployeeStatus);

module.exports = router;
