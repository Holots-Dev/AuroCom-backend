const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 100 },
    comment: { type: String, trim: true, maxlength: 1000 },
    isApproved: { type: Boolean, default: false },
    helpful: { type: Number, default: 0 },
    reports: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        reason: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Ensure one review per user per product
reviewSchema.index({ user: 1, product: 1 }, { unique: true });

// Update product rating when a review is saved or updated
reviewSchema.post("save", async function () {
  await this.constructor.updateProductRating(this.product);
});

reviewSchema.post("findOneAndUpdate", async function (result) {
  if (result) {
    await result.constructor.updateProductRating(result.product);
  }
});

reviewSchema.post("findOneAndDelete", async function (result) {
  if (result) {
    await result.constructor.updateProductRating(result.product);
  }
});

// Static method to update product rating
reviewSchema.statics.updateProductRating = async function (productId) {
  const Product = mongoose.model("Product");
  const reviews = await this.find({
    product: productId,
    isApproved: true,
  });

  if (reviews.length > 0) {
    const ratingAvg =
      reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
    const ratingCount = reviews.length;

    await Product.findByIdAndUpdate(productId, {
      "rating.average": isNaN(ratingAvg) ? 0 : parseFloat(ratingAvg.toFixed(1)),
      "rating.count": ratingCount,
    });
  } else {
    // Reset rating if no approved reviews
    await Product.findByIdAndUpdate(productId, {
      "rating.average": 0,
      "rating.count": 0,
    });
  }
};

module.exports = mongoose.model("Review", reviewSchema);
