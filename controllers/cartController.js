const Product = require("../models/Product");
const User = require("../models/User");

// Get cart
exports.getCart = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate("cart.product", "title mainImage slug")
      .populate("cart.variant");

    // Calculate total
    let total = 0;
    const cartItems = user.cart
      .map((item) => {
        const product = item.product;
        const variant = product.variations.id(item.variant);

        if (!variant) {
          return null;
        }

        const itemTotal = variant.price * item.quantity;
        total += itemTotal;

        return {
          _id: item._id,
          product: {
            _id: product._id,
            title: product.title,
            slug: product.slug,
            mainImage: product.mainImage,
          },
          variant: {
            _id: variant._id,
            attributes: variant.attributes,
            price: variant.price,
            stock: variant.stock,
            sku: variant.sku,
          },
          quantity: item.quantity,
          total: itemTotal,
        };
      })
      .filter((item) => item !== null);

    res.json({
      success: true,
      data: {
        items: cartItems,
        total,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Add to cart
exports.addToCart = async (req, res, next) => {
  try {
    const { productId, variantId, quantity } = req.body;

    // Validate product and variant
    const product = await Product.findById(productId);

    if (!product || !product.isActive) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const variant = product.variations.id(variantId);
    if (!variant) {
      return res.status(404).json({
        success: false,
        message: "Variant not found",
      });
    }

    if (variant.stock < quantity) {
      return res.status(400).json({
        success: false,
        message: "Insufficient stock",
      });
    }

    const user = await User.findById(req.user._id);

    // Check if item already exists in cart
    const existingItemIndex = user.cart.findIndex(
      (item) =>
        item.product.toString() === productId &&
        item.variant.toString() === variantId
    );

    if (existingItemIndex > -1) {
      // Update quantity
      const newQuantity = user.cart[existingItemIndex].quantity + quantity;

      if (variant.stock < newQuantity) {
        return res.status(400).json({
          success: false,
          message: "Insufficient stock for the requested quantity",
        });
      }

      user.cart[existingItemIndex].quantity = newQuantity;
    } else {
      // Add new item
      user.cart.push({
        product: productId,
        variant: variantId,
        quantity,
      });
    }

    await user.save();

    res.json({
      success: true,
      message: "Item added to cart successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Update cart item
exports.updateCartItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const { quantity } = req.body;

    if (quantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be at least 1",
      });
    }

    const user = await User.findById(req.user._id);
    const cartItem = user.cart.id(itemId);

    if (!cartItem) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    // Check stock
    const product = await Product.findById(cartItem.product);
    const variant = product.variations.id(cartItem.variant);

    if (!variant || variant.stock < quantity) {
      return res.status(400).json({
        success: false,
        message: "Insufficient stock",
      });
    }

    cartItem.quantity = quantity;
    await user.save();

    res.json({
      success: true,
      message: "Cart updated successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Remove from cart
exports.removeFromCart = async (req, res, next) => {
  try {
    const { itemId } = req.params;

    const user = await User.findById(req.user._id);
    const cartItem = user.cart.id(itemId);

    if (!cartItem) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    cartItem.deleteOne();
    await user.save();

    res.json({
      success: true,
      message: "Item removed from cart successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Clear cart
exports.clearCart = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    user.cart = [];
    await user.save();

    res.json({
      success: true,
      message: "Cart cleared successfully",
    });
  } catch (error) {
    next(error);
  }
};
