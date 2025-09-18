const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectId, validateOrder } = require('../middleware/validation');

// User routes
router.use(authenticate);

router.post('/', validateOrder, orderController.createOrder);
router.get('/user/orders', orderController.getOrders);
router.get('/user/orders/:id', validateObjectId, orderController.getOrder);
router.post('/:id/cancel', validateObjectId, orderController.cancelOrder);

// Admin routes
router.use(authorize('admin'));

router.get('/', orderController.getOrders);
router.get('/:id', validateObjectId, orderController.getOrder);
router.put('/:id/status', validateObjectId, orderController.updateOrderStatus);
router.put('/:id/payment-status', validateObjectId, orderController.updatePaymentStatus);
router.get('/stats/sales', orderController.getSalesStats);

module.exports = router;