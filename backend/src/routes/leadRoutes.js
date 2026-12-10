const express = require('express');
const multer = require('multer');
const router = express.Router();
const leadController = require('../controllers/leadController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get('/', authenticate, leadController.getLeads);
router.get('/:id', authenticate, leadController.getLeadById);
router.post('/', authenticate, leadController.createLead);
router.post('/bulk-assign', authenticate, authorizeRoles('super_admin', 'branch_admin', 'team_leader'), leadController.bulkAssignLeads);
router.post('/import', authenticate, authorizeRoles('super_admin', 'branch_admin'), upload.single('file'), leadController.importLeads);
router.put('/:id', authenticate, leadController.updateLead);
router.delete('/:id', authenticate, authorizeRoles('super_admin', 'branch_admin'), leadController.deleteLead);

module.exports = router;
