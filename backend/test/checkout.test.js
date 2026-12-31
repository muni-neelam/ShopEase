const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const controller = require("../src/controllers/orderController");
const payments = require("../src/controllers/paymentController");
const Cart = require("../src/models/cartModel");
const Product = require("../src/models/productModel");
const User = require("../src/models/userModel");
const Address = require("../src/models/addressModel");
const Order = require("../src/models/orderModel");
const Payment = require("../src/models/paymentModel");
const gateway = require("../src/gateway");

async function call(fn, id, body = {}, params = {}) {
  const res = {
    code: 200,
    status(code) { this.code = code; return this; },
    json(data) { this.data = JSON.parse(JSON.stringify(data)); },
  };
  await fn({ user: { id }, body, params, query: {} }, res);
  return res;
}

async function shopper(price = 1200, stock = 2) {
  const user = new mongoose.Types.ObjectId();
  await User.create({ _id: user, name: "Test", email: user + "@example.org", password: "test" });
  await Address.create({ user, city: "Pune" });
  const product = await Product.create({ title: "Test", price, stock });
  await Cart.create({ user, items: [{ product: product._id, qty: 1 }] });
  return { user, product };
}

async function request(user, paymentMethod = "COD") {
  const { data, code } = await call(controller.review, user);
  assert.equal(code, 200);
  return { revision: data.revision, expectedTotal: data.total, paymentMethod, discount: 99999 };
}

test("checkout with isolated MongoDB", async t => {
  const rs = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  t.after(async () => { await mongoose.disconnect(); await rs.stop(); });
  await mongoose.connect(rs.getUri());
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const coupon = { coupon: "shopeasefirst", subtotal: 100000 };

  await t.test("removing a coupon clears the saved discount and keeps cart items", async () => {
    const { user } = await shopper();
    assert.equal((await call(controller.applyCoupon, user, coupon)).data.discount, 200);
    assert.equal((await call(require("../src/controllers/cartController").removeCoupon, user)).code, 200);
    const cart = await Cart.findOne({ user });
    assert.equal(cart.coupon, undefined);
    assert.equal(cart.items.length, 1);
    assert.equal((await call(controller.review, user)).data.discount, 0);
  });

  await t.test("rejects fake subtotal, invalid quantities and payment details", async () => {
    const { user } = await shopper(99);
    assert.equal((await call(controller.applyCoupon, user, coupon)).code, 409);
    assert.equal((await call(payments.savePayment, user, { method: "COD", details: {} })).code, 400);
    await Payment.collection.insertOne({ user, method: "CARD", details: { obsolete: true } });
    assert.equal((await call(payments.getPayment, user)).data.details, undefined);
    assert.equal((await call(payments.savePayment, user, { method: "COD" })).code, 200);
    assert.equal((await Payment.collection.findOne({ user })).details, undefined);
    await Cart.updateOne({ user }, { $set: { "items.0.qty": -1 } });
    assert.equal((await call(controller.review, user)).code, 409);
  });

  await t.test("server discount applies once, concurrent requests cannot oversell", async () => {
    const { user, product } = await shopper(1200, 1);
    const second = await shopper();
    await Cart.updateOne({ user: second.user }, { $set: { "items.0.product": product._id } });
    for (const id of [user, second.user]) {
      assert.equal((await call(controller.applyCoupon, id, coupon)).data.discount, 200);
      assert.deepEqual((await User.findById(id)).usedCoupons.toObject(), []);
    }
    const body = await request(user);
    const other = await request(second.user);
    const results = await Promise.all([call(controller.placeOrder, user, body),
      call(controller.placeOrder, user, body), call(controller.placeOrder, second.user, other)]);
    assert.deepEqual(results.map(r => r.code).sort(), [200, 409, 409]);
    const orders = await Order.find({ "items.product": product._id });
    assert.equal(orders.length, 1);
    assert.equal(orders[0].total, 1000);
    assert.equal((await Product.findById(product._id)).stock, 0);
    const winner = orders[0].user;
    assert.equal(await Cart.countDocuments({ user: winner }), 0);
    await Cart.create({ user: winner, items: [{ product: second.product._id, qty: 1 }] });
    assert.equal((await call(controller.applyCoupon, winner, coupon)).code, 409);
  });

  t.mock.method(gateway, "configured", () => true);
  t.mock.method(gateway, "create", async () => ({ id: "plink_test", short_url: "https://example.org/test" }));
  await t.test("gateway failure rolls back reservation and stale reviews cannot order", async t => {
    const { user, product } = await shopper();
    const body = await request(user, "ONLINE");
    const stale = await call(controller.placeOrder, user, { ...body, expectedTotal: 0 });
    assert.equal(stale.code, 409);
    t.mock.method(gateway, "create", async () => { throw new Error("unavailable"); });
    assert.equal((await call(controller.placeOrder, user, body)).code, 503);
    assert.equal((await Product.findById(product._id)).stock, 2);
    assert.equal((await Cart.findOne({ user })).pendingOrder, undefined);
  });

  for (const paid of [true, false]) {
    await t.test(paid ? "verifies paid amount before confirmation" : "expiry releases stock and coupon once", async t => {
      const { user, product } = await shopper();
      await call(controller.applyCoupon, user, coupon);
      const body = await request(user, "ONLINE");
      const placed = await call(controller.placeOrder, user, body);
      assert.equal(placed.code, 200);
      const id = placed.data.orderId;
      const status = () => call(controller.paymentStatus, user, {}, { id });
      const link = { reference_id: id, currency: "INR", amount: 100000, id: "plink_test", status: "paid", amount_paid: 1 };
      t.mock.method(gateway, "lookup", async () => link);
      const awaiting = await status();
      assert.equal(awaiting.data.paymentStatus, "Awaiting");
      assert.equal(awaiting.data.checkoutUrl, placed.data.checkoutUrl);
      assert.equal((await call(controller.placeOrder, user, body)).code, 409);
      link.status = paid ? "paid" : "expired";
      link.amount_paid = paid ? 100000 : 0;
      const result = await Promise.all([status(), status()]);
      assert.equal(result[0].data.paymentStatus, paid ? "Paid" : "Cancelled");
      assert.equal((await Product.findById(product._id)).stock, paid ? 1 : 2);
      assert.equal((await User.findById(user)).usedCoupons.length, paid ? 1 : 0);
      assert.equal(await Cart.countDocuments({ user }), paid ? 0 : 1);
    });
  }
});
