const Order = require("../models/orderModel");
const InstantCart = require("../models/instantCart");
const Cart = require("../models/cartModel");
const Address = require("../models/addressModel");

const mongoose = require("mongoose");
const User = require("../models/userModel");
const Product = require("../models/productModel");
const gateway = require("../gateway");
const { quote, CheckoutError, coupons } = require("../pricing");
const Coupon = require("../models/couponModel");

function endpoint(action) {
  return async (req, res) => {
    try {
      res.json(await action(req));
    } catch (error) {
      if (error instanceof CheckoutError) return res.status(409).json({ message: error.message });
      console.error("Checkout failed", error.name, error.code);
      res.status(503).json({ message: "Checkout unavailable. Refresh to check your order." });
    }
  };
}

async function loadCart(user, session = null, buy) {
  if (buy && (typeof buy !== "string" || !mongoose.isObjectIdOrHexString(buy))) throw new CheckoutError("Invalid checkout");
  const Model = buy ? InstantCart : Cart;
  const cart = await Model.findOne(buy ? { user, _id: buy } : { user }).session(session).populate("items.product");
  if (!cart?.items.length) throw new CheckoutError("Cart is empty");
  if (cart.pendingOrder) throw new CheckoutError("Payment already in progress");
  return cart;
}

async function price(cart, session = null) {
  const user = await User.findById(cart.user).session(session).select("usedCoupons");
  if (!user) throw new CheckoutError("Account unavailable");
  const rule = cart.coupon && !coupons.has(cart.coupon)
    ? await Coupon.findOne({code:cart.coupon,active:true}).session(session) : null;
  return quote(cart, user.usedCoupons, rule);
}

exports.applyCoupon = endpoint(async req => {
  const code = req.body.coupon;
  if (typeof code !== "string" || !code.trim()) throw new CheckoutError("Enter a coupon code");
  const cart = await loadCart(req.user.id);
  cart.coupon = code.trim().toUpperCase();
  const { discount } = await price(cart);
  await cart.save();
  return { success: true, discount, message: "Coupon applied successfully" };
});

exports.review = endpoint(async req => {
  const cart = await loadCart(req.user.id, null, req.query.buy);
  const totals = await price(cart);
  return { ...totals, items: cart.items, revision: cart.updatedAt.toISOString() };
});

async function reserve(user, body, session) {
  const cart = await loadCart(user, session, body.buy);
  const totals = await price(cart, session);
  if (body.revision !== cart.updatedAt.toISOString() || body.expectedTotal !== totals.total)
    throw new CheckoutError("Cart or pricing changed. Refresh your review.");
  const address = await Address.findOne({ user }).session(session).lean();
  if (!address) throw new CheckoutError("Delivery address required");
  for (const item of totals.items) {
    const result = await Product.updateOne(
      { _id: item.product, stock: { $gte: item.qty } },
      { $inc: { stock: -item.qty } }, { session }
    );
    if (!result.modifiedCount) throw new CheckoutError("Insufficient stock");
  }
  if (cart.coupon) {
    const result = await User.updateOne(
      { _id: user, usedCoupons: { $ne: cart.coupon } },
      { $addToSet: { usedCoupons: cart.coupon } }, { session }
    );
    if (!result.modifiedCount) throw new CheckoutError("Coupon already used");
  }
  const online = body.paymentMethod === "ONLINE";
  const order = new Order({
    ...totals, user, address, instant: Boolean(body.buy), paymentMethod: body.paymentMethod,
    status: online ? "Awaiting payment" : "Pending",
    paymentStatus: online ? "Awaiting" : "Due",
  });
  await order.save({ session });
  if (online) {
    cart.pendingOrder = order._id;
    await cart.save({ session });
  } else {
    await cart.constructor.deleteOne({ _id: cart._id }, { session });
  }
  return order;
}

// Only one worker can transition an awaiting order and release its reservation.
async function settle(id, outcome, unpublished = false) {
  await mongoose.connection.transaction(async session => {
    const filter = { _id: id, paymentStatus: "Awaiting" };
    if (unpublished) filter.linkId = null;
    const paid = outcome === "Paid";
    const order = await Order.findOneAndUpdate(filter, {
      $set: { paymentStatus: outcome, status: paid ? "Confirmed" : "Cancelled" },
      $unset: { checkoutUrl: "" },
    }, { session });
    if (!order) return;
    const Model = order.instant ? InstantCart : Cart;
    if (paid) {
      await Model.deleteOne({ pendingOrder: id }, { session });
      return;
    }
    for (const item of order.items) {
      await Product.updateOne({ _id: item.product }, { $inc: { stock: item.qty } }, { session });
    }
    if (order.coupon) {
      await User.updateOne({ _id: order.user }, { $pull: { usedCoupons: order.coupon } }, { session });
    }
    await Model.updateOne({ pendingOrder: id }, {
      $unset: { pendingOrder: "" }, $inc: { __v: 1 },
    }, { session });
  });
}

exports.placeOrder = endpoint(async req => {
  const { paymentMethod } = req.body;
  if (!["COD", "ONLINE"].includes(paymentMethod)) throw new CheckoutError("Invalid payment method");
  if (paymentMethod === "ONLINE" && !gateway.configured()) throw new CheckoutError("Online payment unavailable");
  let order;
  await mongoose.connection.transaction(async session => {
    order = await reserve(req.user.id, req.body, session);
  });
  if (paymentMethod === "COD") return { orderId: order._id };
  try {
    const link = await gateway.create(order);
    if (!link.id || !link.short_url || new URL(link.short_url).protocol !== "https:")
      throw new Error("Invalid payment link");
    const result = await Order.updateOne(
      { _id: order._id, paymentStatus: "Awaiting", linkId: null },
      { $set: { linkId: link.id, checkoutUrl: link.short_url } }
    );
    if (!result.modifiedCount) throw new Error("Reservation expired");
    return { orderId: order._id, checkoutUrl: link.short_url };
  } catch (error) {
    await settle(order._id, "Cancelled", true);
    throw error;
  }
});

async function reconcile(order) {
  if (!order.linkId) {
    // Recover a crash between reservation and publication of the hosted URL.
    if (Date.now() - order.createdAt.getTime() > 120000)
      await settle(order._id, "Cancelled", true);
    return;
  }
  const outcome = gateway.outcome(order, await gateway.lookup(order.linkId));
  if (outcome !== "Awaiting") await settle(order._id, outcome);
}

exports.paymentStatus = endpoint(async req => {
  const filter = { _id: req.params.id, user: req.user.id, paymentMethod: "ONLINE" };
  const order = await Order.findOne(filter);
  if (!order) throw new CheckoutError("Order unavailable");
  if (order.paymentStatus === "Awaiting") await reconcile(order);
  return Order.findOne(filter).select("paymentStatus total +checkoutUrl");
});

exports.reconcilePayments = async function reconcilePayments() {
  try {
    if (gateway.configured()) {
      for await (const order of Order.find({ paymentStatus: "Awaiting" }).cursor()) {
        try {
          await reconcile(order);
        } catch {
          console.error("Payment verification deferred", order.id);
        }
      }
    }
  } catch {
    console.error("Payment reconciliation unavailable");
  } finally {
    setTimeout(reconcilePayments, 60000).unref();
  }
};

// get all orders
exports.getUserOrders = async (req, res) => {
  try {
    const userId = req.user.id;

    const orders = await Order.find({ user: userId })
      .populate("items.product")
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    console.error("Fetch orders error:", error);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
};
