const mongoose = require('mongoose');

const variationSchema = new mongoose.Schema({
  attributes: {
    color: String,
    size: String,
    // Add other variation attributes as needed
  },
  sku: { type: String, required: true, unique: true },
  price: { type: Number, required: true, min: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  images: [String]
});

const productSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  description: { type: String, required: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  subcategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  brand: String,
  variations: [variationSchema],
  specifications: mongoose.Schema.Types.Mixed,
  mainImage: { type: String, required: true },
  images: [String],
  rating: {
    average: { type: Number, default: 0, min: 0, max: 5 },
    count: { type: Number, default: 0 }
  },
  isActive: { type: Boolean, default: true },
  tags: [String]
}, {
  timestamps: true
});

// Create indexes for search and filtering
productSchema.index({ title: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1, subcategory: 1 });
productSchema.index({ 'rating.average': -1 });
productSchema.index({ createdAt: -1 });
productSchema.pre('save', function(next) {
  if (isNaN(this.rating.average)) {
    this.rating.average = 0;
  }
  if (isNaN(this.rating.count)) {
    this.rating.count = 0;
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);