const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Review = require("../models/Review");
const Category = require("../models/Category");
const StoreSettings = require("../models/StoreSettings");

// Get dashboard statistics
exports.getDashboardStats = async (req, res, next) => {
  try {
    // Total counts
    const totalUsers = await User.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const totalCategories = await Category.countDocuments();

    // Recent orders
    const recentOrders = await Order.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .limit(5);

    // Sales statistics
    const today = new Date();
    const startOfToday = new Date(today.setHours(0, 0, 0, 0));
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const todaySales = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startOfToday },
          paymentStatus: "completed",
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$total" },
          count: { $sum: 1 },
        },
      },
    ]);

    const monthlySales = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startOfMonth },
          paymentStatus: "completed",
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$total" },
          count: { $sum: 1 },
        },
      },
    ]);

    // Low stock products
    const lowStockProducts = await Product.find({
      "variations.stock": { $lt: 10 },
      isActive: true,
    })
      .select("title slug mainImage variations")
      .limit(5);

    // Pending reviews
    const pendingReviews = await Review.countDocuments({ isApproved: false });

    const stats = {
      totals: {
        users: totalUsers,
        products: totalProducts,
        orders: totalOrders,
        categories: totalCategories,
        pendingReviews,
      },
      sales: {
        today: todaySales[0] || { total: 0, count: 0 },
        month: monthlySales[0] || { total: 0, count: 0 },
      },
      recentOrders,
      lowStockProducts,
    };

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

// Get all users (admin)
exports.getUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let filter = {};

    if (req.query.role) {
      filter.role = req.query.role;
    }

    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: "i" } },
        { email: { $regex: req.query.search, $options: "i" } },
      ];
    }

    const users = await User.find(filter)
      .select("-password -refreshTokens -verificationToken -resetPasswordToken")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(filter);

    res.json({
      success: true,
      data: {
        users,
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

// Get user by ID (admin)
exports.getUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id).select(
      "-password -refreshTokens -verificationToken -resetPasswordToken"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Get user's orders
    const orders = await Order.find({ user: id })
      .sort({ createdAt: -1 })
      .limit(5);

    // Get user's reviews
    const reviews = await Review.find({ user: id })
      .populate("product", "title")
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        user,
        orders,
        reviews,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Update user (admin)
exports.updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Prevent role escalation
    if (updates.role && req.user.role !== "superadmin") {
      delete updates.role;
    }

    const user = await User.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).select(
      "-password -refreshTokens -verificationToken -resetPasswordToken"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      message: "User updated successfully",
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

// Delete user (admin)
exports.deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if user has orders
    const orderCount = await Order.countDocuments({ user: id });
    if (orderCount > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete user with existing orders",
      });
    }

    const user = await User.findByIdAndDelete(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Delete user's reviews
    await Review.deleteMany({ user: id });

    res.json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Get store settings
exports.getStoreSettings = async (req, res, next) => {
  try {
    const settings = await StoreSettings.getSettings();

    res.json({
      success: true,
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};

// Update store settings
exports.updateStoreSettings = async (req, res, next) => {
  try {
    const updates = req.body;

    // Handle logo upload
    if (req.file) {
      updates.logo = {
        url: req.file.path,
        publicId: req.file.filename,
      };
    }

    let settings = await StoreSettings.findOne();

    if (settings) {
      settings = await StoreSettings.findByIdAndUpdate(settings._id, updates, {
        new: true,
        runValidators: true,
      });
    } else {
      settings = await StoreSettings.create(updates);
    }

    res.json({
      success: true,
      message: "Store settings updated successfully",
      data: { settings },
    });
  } catch (error) {
    next(error);
  }
};
