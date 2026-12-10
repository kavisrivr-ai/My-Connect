const express = require('express');
const router = express.Router();
const followUpController = require('../controllers/followUpController');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, followUpController.getFollowUps);
router.post('/', authenticate, followUpController.createFollowUp);
router.put('/:id', authenticate, followUpController.updateFollowUp);

module.exports = router;
