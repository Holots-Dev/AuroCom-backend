const mongoose = require('mongoose');

const storeSettingsSchema = new mongoose.Schema({
  storeName: { type: String, required: true, default: 'My Ecommerce Store' },
  logo: { 
    url: { type: String, default: '' },
    publicId: { type: String, default: '' }
  },
  description: String,
  contactEmail: { type: String, required: true },
  currency: { type: String, default: 'USD' },
  currencySymbol: { type: String, default: '$' },
  taxRate: { type: Number, default: 0, min: 0, max: 100 },
  shippingCost: { type: Number, default: 0, min: 0 },
  freeShippingThreshold: { type: Number, default: 0, min: 0 },
  socialMedia: {
    facebook: String,
    instagram: String,
    twitter: String,
    youtube: String
  },
  seo: {
    metaTitle: String,
    metaDescription: String,
    keywords: [String]
  },
  maintenanceMode: { type: Boolean, default: false }
}, {
  timestamps: true
});

// Only one settings document should exist
storeSettingsSchema.statics.getSettings = async function() {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create({});
  }
  return settings;
};

module.exports = mongoose.model('StoreSettings', storeSettingsSchema);