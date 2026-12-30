const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  method: { type: String, enum: ["COD", "ONLINE"] }
});

module.exports = mongoose.model("Payment", paymentSchema);
