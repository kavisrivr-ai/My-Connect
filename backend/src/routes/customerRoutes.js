const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, customerController.getCustomers);
router.get('/:id', authenticate, customerController.getCustomer360);
router.post('/', authenticate, customerController.createCustomer);
router.post('/:id/notes', authenticate, customerController.addCustomerNote);

module.exports = router;
