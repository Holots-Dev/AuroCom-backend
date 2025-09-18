const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, trim: true, maxlength: 100 },
  comment: { type: String, trim: true, maxlength: 1000 },
  isApproved: { type: Boolean, default: false },
  helpful: { type: Number, default: 0 },
  reports: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reason: String,
    createdAt: { type: Date, default: Date.now }
  }]
}, {
  timestamps: true
});

// Ensure one review per user per product
reviewSchema.index({ user: 1, product: 1 }, { unique: true });

// Update product rating when a review is saved
reviewSchema.post('save', async function() {
  const Product = mongoose.model('Product');
  const reviews = await mongoose.model('Review').find({ 
    product: this.product, 
    isApproved: true 
  });
  
  const ratingAvg = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  const ratingCount = reviews.length;
  
  await Product.findByIdAndUpdate(this.product, {
    'rating.average': ratingAvg,
    'rating.count': ratingCount
  });
});

module.exports = mongoose.model('Review', reviewSchema);