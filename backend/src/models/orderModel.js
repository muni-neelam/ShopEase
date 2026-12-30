const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  items: [
    {
      product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product"
      },
      size: String,
      color: String,
      qty: Number,
      price: Number
    }
  ],

  address: {
    name: String,
    phone: String,
    street: String,
    city: String,
    state: String,
    pincode: String
  },

  paymentMethod: {
    type: String,
    enum: ["COD", "UPI", "CARD", "ONLINE"],
    default: "COD"
  },

  instant: Boolean,
  coupon: String,
  linkId: String,
  checkoutUrl: { type: String, select: false },
  paymentStatus: { type: String, enum: ["Due", "Awaiting", "Paid", "Cancelled"], index: true },
  subtotal: Number,
  discount: { type: Number, default: 0 },
  total: Number,

  status: {
    type: String,
    default: "Pending",
    enum: ["Awaiting payment", "Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"]
  }
}, { timestamps: true });

module.exports = mongoose.model("Order", orderSchema);
