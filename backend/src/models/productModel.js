const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  price: { type: Number, required: true },
  image: String,
  stock: { type: Number, default: 0 },
  category: String,
  sizes: { type: [String], default() { return this.category === "clothing" ? ["S", "M", "L"] : []; } },
  colors: { type: [String], default() { return this.category === "clothing" ? ["white", "lightblue", "black"] : []; } }
}, { timestamps: true });

productSchema.index({ title: "text", category: "text", description: "text" }, { weights: { title: 5, category: 3 } });
productSchema.index({ category: 1, price: 1 });

module.exports = mongoose.model('Product', productSchema);
