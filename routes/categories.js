const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validation');
const { uploadCategoryImage } = require('../middleware/upload');

// Public routes
router.get('/', categoryController.getCategories);
router.get('/:slug', categoryController.getCategory);
router.get('/:slug/products', categoryController.getCategoryProducts);

// Admin routes
router.use(authenticate, authorize('admin'));

router.get('/admin/:id', validateObjectId, categoryController.getCategoryById);
router.post('/', uploadCategoryImage.single('image'), categoryController.createCategory);
router.put('/:id', validateObjectId, uploadCategoryImage.single('image'), categoryController.updateCategory);
router.delete('/:id', validateObjectId, categoryController.deleteCategory);
router.patch('/:id/toggle-status', validateObjectId, categoryController.toggleCategoryStatus);

module.exports = router;