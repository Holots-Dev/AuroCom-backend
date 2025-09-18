const express = require("express");
const router = express.Router();
const cartController = require("../controllers/cartController");
const { authenticate } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/validation");

router.use(authenticate);

router.get("/", cartController.getCart);
router.post("/add", cartController.addToCart);
router.put("/:itemId", validateObjectId, cartController.updateCartItem);
router.delete("/:itemId", validateObjectId, cartController.removeFromCart);
router.delete("/", cartController.clearCart);

module.exports = router;
