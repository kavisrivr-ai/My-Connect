const express = require('express');
const router = express.Router();
const callController = require('../controllers/callController');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, callController.getCalls);
router.get('/pending-dispositions', authenticate, callController.getPendingDispositions);
router.post('/initiate', authenticate, callController.initiateCall);
router.post('/simulate-incoming', authenticate, callController.simulateIncomingCall);
router.patch('/:id/status', authenticate, callController.updateCallStatus);

module.exports = router;
