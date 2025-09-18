const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validation');
const { uploadAvatar } = require('../middleware/upload');

router.use(authenticate, authorize('admin'));

router.get('/dashboard/stats', adminController.getDashboardStats);
router.get('/users', adminController.getUsers);
router.get('/users/:id', validateObjectId, adminController.getUser);
router.put('/users/:id', validateObjectId, adminController.updateUser);
router.delete('/users/:id', validateObjectId, adminController.deleteUser);
router.get('/settings', adminController.getStoreSettings);
router.put('/settings', uploadAvatar.single('logo'), adminController.updateStoreSettings);

module.exports = router;