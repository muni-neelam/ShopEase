const Cart = require("../models/cartModel");
const InstantCart = require("../models/instantCart");
const Product = require("../models/productModel");
const { validOptions } = require("../pricing");
const { isObjectIdOrHexString } = require("mongoose");

function action(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (error.name === "VersionError" || error.code === 11000)
        return res.status(409).json({ message: "Cart changed. Refresh and retry." });
      res.status(500).json({ message: "Unable to update cart" });
    }
  };
}

exports.getCart = action(async (req, res) => {
  const user = req.user.id;
  const cart = await Cart.findOne({ user }).populate("items.product");
  res.json(cart || { user, items: [] });
});

function update(instant) {
  return action(async (req, res) => {
    const user = req.user.id;
    const { productId, qty = 1, size, color, itemId } = req.body;
    if (!isObjectIdOrHexString(productId) || !Number.isSafeInteger(qty) || qty < 1)
      return res.status(400).json({ message: "Invalid product or quantity" });
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Product unavailable" });
    if (!validOptions(product, { size, color }))
      return res.status(400).json({ message: "Choose available product options" });

    const Model = instant ? InstantCart : Cart;
    const cart = await Model.findOne({ user }) || new Model({ user });
    if (cart.pendingOrder)
      return res.status(409).json({ message: "Payment in progress", orderId: cart.pendingOrder });
    if (instant) cart.items = [];
    const line = cart.items.find(i => i.product.equals(product._id) && i.size === size && i.color === color);
    if (itemId && line?.id !== itemId)
      return res.status(409).json({ message: "Item changed. Refresh your cart." });
    if (line) line.qty = itemId ? qty : line.qty + qty;
    else cart.items.push({ product: product._id, qty, size, color });
    const count = cart.items.reduce((n, i) => n + (i.product.equals(product._id) ? i.qty : 0), 0);
    if (count > product.stock) return res.status(409).json({ message: "Insufficient stock" });
    cart.coupon = undefined;
    await cart.save();
    if (instant) return res.json({ buy: cart.id });
    res.json(await cart.populate("items.product"));
  });
}

exports.addToCart = update(false);
exports.buyNow = update(true);

exports.removeCoupon = action(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart || cart.pendingOrder) return res.status(409).json({ message: "Cart unavailable" });
  cart.coupon = undefined;
  await cart.save();
  res.json({ success: true });
});

exports.removeFromCart = action(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart || cart.pendingOrder) return res.status(409).json({ message: "Cart unavailable" });
  const item = cart.items.id(req.body.itemId);
  if (!item) return res.status(404).json({ message: "Item unavailable" });
  item.deleteOne();
  cart.coupon = undefined;
  await cart.save();
  res.json(await cart.populate("items.product"));
});
