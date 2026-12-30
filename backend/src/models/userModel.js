const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    refreshToken: { type: String },
    role: { type: String, enum: ["customer", "admin"], default: "customer" },
    emailVerified: Boolean,
    sessionVersion: { type: Number, default: 0 },
    verifyHash: { type: String, select: false },
    verifyUntil: { type: Date, select: false },
    resetHash: { type: String, select: false },
    resetUntil: { type: Date, select: false },
    image: {
      type: String, // Base64 image string
      default: null,
    },
    usedCoupons: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
