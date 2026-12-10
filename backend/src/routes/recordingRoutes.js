const express = require('express');
const router = express.Router();
const recordingController = require('../controllers/recordingController');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, recordingController.getRecordings);
router.post('/:id/access-url', authenticate, recordingController.getRecordingAccessUrl);
router.get('/stream/:token', recordingController.streamRecordingByToken);

module.exports = router;
