const express = require('express');
const router = express.Router();
const branchController = require('../controllers/branchController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

router.get('/', authenticate, branchController.getBranches);
router.get('/:id', authenticate, branchController.getBranchById);
router.post('/', authenticate, authorizeRoles('super_admin'), branchController.createBranch);
router.put('/:id', authenticate, authorizeRoles('super_admin'), branchController.updateBranch);
router.delete('/:id', authenticate, authorizeRoles('super_admin'), branchController.deleteBranch);

module.exports = router;
