const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectId, validateProduct } = require('../middleware/validation');
const { uploadProductImages } = require('../middleware/upload');

// Public routes
router.get('/', productController.getProducts);
router.get('/search', productController.searchProducts);
router.get('/:slug', productController.getProduct);
router.get('/:slug/reviews', productController.getProductReviews);

// Admin routes
router.use(authenticate, authorize('admin'));

router.get('/admin/:id', validateObjectId, productController.getProductById);
router.post('/', uploadProductImages.array('images', 5), validateProduct, productController.createProduct);
router.put('/:id', validateObjectId, uploadProductImages.array('images', 5), validateProduct, productController.updateProduct);
router.delete('/:id', validateObjectId, productController.deleteProduct);
router.patch('/:id/toggle-status', validateObjectId, productController.toggleProductStatus);

module.exports = router;