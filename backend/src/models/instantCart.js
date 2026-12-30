const mongoose = require("mongoose");
const Cart = require("./cartModel");

module.exports = mongoose.model("InstantCart", Cart.schema.clone());
