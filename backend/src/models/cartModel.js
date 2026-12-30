const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  size: String,
  color: String,
  qty: { type: Number, default: 1 },
});

const cartSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true },
  coupon: String,
  pendingOrder: mongoose.Schema.Types.ObjectId,
  items: [cartItemSchema]
}, { timestamps: true, optimisticConcurrency: true });

module.exports = mongoose.model('Cart', cartSchema);
