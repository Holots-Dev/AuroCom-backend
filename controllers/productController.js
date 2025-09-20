const Product = require("../models/Product");
const Category = require("../models/Category");
const Review = require("../models/Review");

// Get all products with filtering, sorting, and pagination
exports.getProducts = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip = (page - 1) * limit;

    // Build filter object
    let filter = { isActive: true };

    // Category filter
    if (req.query.category) {
      filter.category = req.query.category;
    }

    // Subcategory filter
    if (req.query.subcategory) {
      filter.subcategory = req.query.subcategory;
    }

    // Price range filter
    if (req.query.minPrice || req.query.maxPrice) {
      filter["variations.price"] = {};
      if (req.query.minPrice) {
        filter["variations.price"].$gte = parseFloat(req.query.minPrice);
      }
      if (req.query.maxPrice) {
        filter["variations.price"].$lte = parseFloat(req.query.maxPrice);
      }
    }

    // Rating filter
    if (req.query.minRating) {
      const minRating = parseFloat(req.query.minRating);
      if (!isNaN(minRating)) {
        filter["rating.average"] = { $gte: minRating };
      }
    }

    // In the review post-save hook, add validation:
    // reviewSchema.post("save", async function () {
    //   const Product = mongoose.model("Product");
    //   const reviews = await mongoose.model("Review").find({
    //     product: this.product,
    //     isApproved: true,
    //   });

    //   if (reviews.length > 0) {
    //     const ratingAvg =
    //       reviews.reduce((sum, review) => sum + review.rating, 0) /
    //       reviews.length;
    //     const ratingCount = reviews.length;

    //     await Product.findByIdAndUpdate(this.product, {
    //       "rating.average": isNaN(ratingAvg) ? 0 : ratingAvg,
    //       "rating.count": ratingCount,
    //     });
    //   }
    // });

    // Search filter
    if (req.query.search) {
      filter.$text = { $search: req.query.search };
    }

    // Build sort object
    let sort = {};
    switch (req.query.sort) {
      case "price_asc":
        sort = { "variations.price": 1 };
        break;
      case "price_desc":
        sort = { "variations.price": -1 };
        break;
      case "rating":
        sort = { "rating.average": -1 };
        break;
      case "newest":
        sort = { createdAt: -1 };
        break;
      case "oldest":
        sort = { createdAt: 1 };
        break;
      default:
        sort = { createdAt: -1 };
    }

    const products = await Product.find(filter)
      .populate("category", "name slug")
      .populate("subcategory", "name slug")
      .sort(sort)
      .skip(skip)
      .limit(limit);

    const total = await Product.countDocuments(filter);

    res.json({
      success: true,
      data: {
        products,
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

// Get single product
exports.getProduct = async (req, res, next) => {
  try {
    const { slug } = req.params;

    const product = await Product.findOne({ slug, isActive: true })
      .populate("category", "name slug")
      .populate("subcategory", "name slug");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Get related products
    const relatedProducts = await Product.find({
      category: product.category,
      isActive: true,
      _id: { $ne: product._id },
    })
      .limit(4)
      .select("title slug mainImage price rating");

    // Get reviews
    const reviews = await Review.find({
      product: product._id,
      isApproved: true,
    })
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        product,
        relatedProducts,
        reviews,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get product by ID (admin)
exports.getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id)
      .populate("category", "name")
      .populate("subcategory", "name");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      data: { product },
    });
  } catch (error) {
    next(error);
  }
};

// Create product (admin)
exports.createProduct = async (req, res, next) => {
  try {
    const productData = req.body;

    // Handle image upload
    if (req.files && req.files.length > 0) {
      const images = req.files.map((file) => file.path);
      productData.mainImage = images[0];
      productData.images = images;
    }

    const product = await Product.create(productData);

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: { product },
    });
  } catch (error) {
    next(error);
  }
};

// Update product (admin)
exports.updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Handle image upload
    if (req.files && req.files.length > 0) {
      const images = req.files.map((file) => file.path);
      updates.mainImage = images[0];
      updates.images = images;
    }

    const product = await Product.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      message: "Product updated successfully",
      data: { product },
    });
  } catch (error) {
    next(error);
  }
};

// Delete product (admin)
exports.deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // TODO: Delete images from Cloudinary

    res.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Toggle product status (admin)
exports.toggleProductStatus = async (req, res, next) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    product.isActive = !product.isActive;
    await product.save();

    res.json({
      success: true,
      message: `Product ${
        product.isActive ? "activated" : "deactivated"
      } successfully`,
      data: { product },
    });
  } catch (error) {
    next(error);
  }
};

// Get product reviews
exports.getProductReviews = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const product = await Product.findOne({ slug });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const reviews = await Review.find({
      product: product._id,
      isApproved: true,
    })
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Review.countDocuments({
      product: product._id,
      isApproved: true,
    });

    res.json({
      success: true,
      data: {
        reviews,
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

// Search products
exports.searchProducts = async (req, res, next) => {
  try {
    const { q } = req.query;
    const limit = parseInt(req.query.limit) || 10;

    if (!q) {
      return res.status(400).json({
        success: false,
        message: "Search query is required",
      });
    }

    const products = await Product.find(
      { $text: { $search: q }, isActive: true },
      { score: { $meta: "textScore" } }
    )
      .sort({ score: { $meta: "textScore" } })
      .limit(limit)
      .select("title slug mainImage price rating");

    res.json({
      success: true,
      data: { products },
    });
  } catch (error) {
    next(error);
  }
};
