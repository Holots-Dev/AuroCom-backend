const Order = require("../models/Order");
const Product = require("../models/Product");
const User = require("../models/User");
const { addToQueue } = require("../services/queueService");

// Create order
exports.createOrder = async (req, res, next) => {
  try {
    const orderData = req.body;
    orderData.user = req.user._id;

    // Calculate totals and validate stock
    let subtotal = 0;

    for (const item of orderData.items) {
      const product = await Product.findById(item.product);

      if (!product || !product.isActive) {
        return res.status(400).json({
          success: false,
          message: `Product ${item.product} not found or unavailable`,
        });
      }

      // Find the specific variant
      const variant = product.variations.id(item.variant);
      if (!variant) {
        return res.status(400).json({
          success: false,
          message: `Variant ${item.variant} not found for product ${product.title}`,
        });
      }

      // Check stock
      if (variant.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.title}`,
        });
      }

      // Set item details
      item.price = variant.price;
      item.name = product.title;
      item.image = product.mainImage;
      item.sku = variant.sku;

      // Update subtotal
      subtotal += variant.price * item.quantity;

      // Reduce stock
      variant.stock -= item.quantity;
      await product.save();
    }

    // Calculate totals
    const storeSettings =
      await require("../models/StoreSettings").getSettings();
    const tax = subtotal * (storeSettings.taxRate / 100);
    const shippingFee =
      subtotal >= storeSettings.freeShippingThreshold
        ? 0
        : storeSettings.shippingCost;
    const total = subtotal + tax + shippingFee;

    orderData.subtotal = subtotal;
    orderData.tax = tax;
    orderData.shippingFee = shippingFee;
    orderData.total = total;

    // Create order
    const order = await Order.create(orderData);

    // Populate for response
    await order.populate("items.product", "title slug");

    // Send confirmation email
    await addToQueue("email", {
      to: req.user.email,
      subject: "Order Confirmation",
      template: "order-confirmation",
      context: {
        name: req.user.name,
        orderId: order.orderId,
        orderDate: order.createdAt.toLocaleDateString(),
        total: order.total.toFixed(2),
        items: order.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.price,
        })),
      },
    });

    // Add notification
    const user = await User.findById(req.user._id);
    user.notifications.push({
      title: "Order Placed",
      message: `Your order #${order.orderId} has been placed successfully.`,
      type: "success",
      link: `/orders/${order._id}`,
    });
    await user.save();

    // Clear user's cart
    user.cart = [];
    await user.save();

    res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: { order },
    });
  } catch (error) {
    next(error);
  }
};

// Get all orders (admin)
exports.getOrders = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build filter
    let filter = {};

    if (req.query.status) {
      filter.orderStatus = req.query.status;
    }

    if (req.query.paymentStatus) {
      filter.paymentStatus = req.query.paymentStatus;
    }

    if (req.query.startDate && req.query.endDate) {
      filter.createdAt = {
        $gte: new Date(req.query.startDate),
        $lte: new Date(req.query.endDate),
      };
    }

    const orders = await Order.find(filter)
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Order.countDocuments(filter);

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get order by ID (admin)
exports.getOrder = async (req, res, next) => {
  try {
    const { id } = req.params;

    const order = await Order.findById(id)
      .populate("user", "name email")
      .populate("items.product", "title slug");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.json({
      success: true,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
};

// Update order status (admin)
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { orderStatus, trackingNumber } = req.body;

    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const previousStatus = order.orderStatus;
    order.orderStatus = orderStatus;

    if (trackingNumber) {
      order.trackingNumber = trackingNumber;
    }

    await order.save();

    // Send status update email if status changed
    if (previousStatus !== orderStatus) {
      await addToQueue("email", {
        to: order.user.email,
        subject: `Order Status Updated - #${order.orderId}`,
        template: "order-status-update",
        context: {
          name: order.user.name,
          orderId: order.orderId,
          previousStatus,
          newStatus: orderStatus,
          trackingNumber: order.trackingNumber,
        },
      });

      // Add notification to user
      const user = await User.findById(order.user);
      if (user) {
        user.notifications.push({
          title: "Order Status Updated",
          message: `Your order #${order.orderId} status has been updated to ${orderStatus}.`,
          type: "info",
          link: `/orders/${order._id}`,
        });
        await user.save();
      }
    }

    res.json({
      success: true,
      message: "Order status updated successfully",
      data: { order },
    });
  } catch (error) {
    next(error);
  }
};

// Update payment status (admin)
exports.updatePaymentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { paymentStatus } = req.body;

    const order = await Order.findByIdAndUpdate(
      id,
      { paymentStatus },
      { new: true, runValidators: true }
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.json({
      success: true,
      message: "Payment status updated successfully",
      data: { order },
    });
  } catch (error) {
    next(error);
  }
};

// Cancel order
exports.cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;

    const order = await Order.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    // Only allow cancellation for pending or confirmed orders
    if (!["pending", "confirmed"].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Order cannot be cancelled at this stage",
      });
    }

    // Restore product stock
    for (const item of order.items) {
      const product = await Product.findById(item.product);
      if (product) {
        const variant = product.variations.id(item.variant);
        if (variant) {
          variant.stock += item.quantity;
          await product.save();
        }
      }
    }

    order.orderStatus = "cancelled";
    await order.save();

    // Send cancellation email
    await addToQueue("email", {
      to: req.user.email,
      subject: "Order Cancelled",
      template: "order-cancelled",
      context: {
        name: req.user.name,
        orderId: order.orderId,
      },
    });

    // Add notification
    const user = await User.findById(req.user._id);
    user.notifications.push({
      title: "Order Cancelled",
      message: `Your order #${order.orderId} has been cancelled.`,
      type: "info",
      link: `/orders/${order._id}`,
    });
    await user.save();

    res.json({
      success: true,
      message: "Order cancelled successfully",
      data: { order },
    });
  } catch (error) {
    next(error);
  }
};

// Get sales statistics (admin)
exports.getSalesStats = async (req, res, next) => {
  try {
    const { period = "month" } = req.query;

    let startDate;
    const endDate = new Date();

    switch (period) {
      case "week":
        startDate = new Date();
        startDate.setDate(startDate.getDate() - 7);
        break;
      case "month":
        startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      case "quarter":
        startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 3);
        break;
      case "year":
        startDate = new Date();
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
      default:
        startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 1);
    }

    // Get sales data
    const salesData = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate, $lte: endDate },
          paymentStatus: "completed",
        },
      },
      {
        $group: {
          _id: null,
          totalSales: { $sum: "$total" },
          totalOrders: { $sum: 1 },
          averageOrderValue: { $avg: "$total" },
        },
      },
    ]);

    // Get sales by day for chart
    const salesByDay = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate, $lte: endDate },
          paymentStatus: "completed",
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          total: { $sum: "$total" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Get top products
    const topProducts = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate, $lte: endDate },
          paymentStatus: "completed",
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.product",
          totalQuantity: { $sum: "$items.quantity" },
          totalRevenue: {
            $sum: { $multiply: ["$items.quantity", "$items.price"] },
          },
        },
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      {
        $project: {
          name: "$product.title",
          totalQuantity: 1,
          totalRevenue: 1,
        },
      },
    ]);

    const result = {
      period: {
        start: startDate,
        end: endDate,
      },
      summary: salesData[0] || {
        totalSales: 0,
        totalOrders: 0,
        averageOrderValue: 0,
      },
      salesByDay,
      topProducts,
    };

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
