const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validation');

router.use(authenticate);

router.get('/profile', userController.getProfile);
router.put('/profile', userController.updateProfile);
router.put('/change-password', userController.changePassword);

router.get('/addresses', userController.getAddresses);
router.post('/addresses', userController.addAddress);
router.put('/addresses/:addressId', validateObjectId, userController.updateAddress);
router.delete('/addresses/:addressId', validateObjectId, userController.deleteAddress);

router.get('/orders', userController.getOrders);
router.get('/orders/:orderId', validateObjectId, userController.getOrder);

router.get('/reviews', userController.getReviews);

router.get('/notifications', userController.getNotifications);
router.put('/notifications/:notificationId/read', validateObjectId, userController.markNotificationAsRead);
router.put('/notifications/read-all', userController.markAllNotificationsAsRead);
router.delete('/notifications/:notificationId', validateObjectId, userController.deleteNotification);

module.exports = router;