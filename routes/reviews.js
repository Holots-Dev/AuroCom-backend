const express = require("express");
const router = express.Router();
const reviewController = require("../controllers/reviewController");
const { authenticate, authorize } = require("../middleware/auth");
const {
  validateObjectId,
  validateReview,
} = require("../middleware/validation");

// Public routes
router.get(
  "/product/:productId",
  validateObjectId,
  reviewController.getProductReviews
);

// User routes
router.use(authenticate);

router.post(
  "/product/:productId",
  validateObjectId,
  validateReview,
  reviewController.createReview
);
router.put(
  "/:id",
  validateObjectId,
  validateReview,
  reviewController.updateReview
);
router.delete("/:id", validateObjectId, reviewController.deleteReview);
router.post("/:id/report", validateObjectId, reviewController.reportReview);
router.post("/:id/helpful", validateObjectId, reviewController.helpfulReview);

// Admin routes
router.use(authorize("admin"));

router.get("/", reviewController.getReviews);
router.patch("/:id/approve", validateObjectId, reviewController.approveReview);

module.exports = router;
