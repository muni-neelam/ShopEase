const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const Product = require("../src/models/productModel");
const User = require("../src/models/userModel");
const Address = require("../src/models/addressModel");
const Order = require("../src/models/orderModel");

test("catalog and buying options", async t => {
  process.env.JWT_ACCESS_SECRET = "isolated-test";
  const rs = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const app = express();
  app.use(express.json());
  app.use("/products", require("../src/routes/productsRoute"));
  app.use("/cart", require("../src/routes/cartRoute"));
  app.use("/order", require("../src/routes/orderRoute"));
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    await mongoose.disconnect();
    await rs.stop();
  });
  await mongoose.connect(rs.getUri());
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const [a, b] = await User.create(["Alex", "Sam"].map(name => ({
    name, email: name + "@example.org", password: "test",
  })));
  const shirt = await Product.create({ title: "Cotton shirt", category: "clothing", stock: 3, price: 100 });
  await Product.create({ title: "Silk shirt", category: "clothing", stock: 5, price: 200 });
  await Product.create({ title: "Cotton blanket", category: "home", price: 80, stock: 1 });
  await Address.create({ user: a.id, city: "Pune" });

  async function request(path, method = "GET", body, user = a, code = 200) {
    const headers = { "Content-Type": "application/json" };
    if (user) headers.Authorization = "Bearer " + jwt.sign({ id: user.id }, process.env.JWT_ACCESS_SECRET);
    const response = await fetch("http://127.0.0.1:" + server.address().port + path, {
      method, headers, body: JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, code, JSON.stringify(result));
    return result;
  }

  await t.test("ranked search combines budget, pagination, sorting and categories", async () => {
    const result = await request("/products?q=shirt%20under%20₹200&category=clothing");
    assert.equal(result.total, 1);
    assert.equal(result.items[0]._id, shirt.id);
    assert.deepEqual(result.items[0].sizes, ["S", "M", "L"]);
    const page = await request("/products?sort=high&limit=1&page=2&min=100&max=200");
    assert.equal(page.pages, 2);
    assert.equal(page.items[0].price, 100);
    await request("/products?page=-1", "GET", undefined, a, 400);
  });

  await t.test("availability applies before pagination and counts", async () => {
    await Product.create({ title: "Unavailable jacket", category: "clothing", stock: 0, price: 10 });
    const result = await request("/products?category=clothing&stock=1&limit=1&sort=low");
    assert.equal(result.total, 2);
    assert.equal(result.items[0]._id, shirt.id);
  });

  await t.test("wishlist is authenticated, persistent and isolated", async () => {
    const url = "/products/" + shirt.id + "/wishlist";
    await request(url, "PUT", {}, null, 401);
    await request(url, "PUT");
    await request(url, "PUT");
    assert.deepEqual(await request("/products/wishlist"), [shirt.id]);
    assert.equal((await request("/products/saved")).total, 1);
    assert.equal((await request("/products/saved", "GET", undefined, b)).total, 0);
    await request(url, "DELETE");
    assert.deepEqual(await request("/products/wishlist"), []);
  });

  await t.test("rating updates replace a single customer's review", async () => {
    const url = "/products/" + shirt.id + "/reviews";
    await request(url, "PUT", { rating: 10, comment: "Test" }, a, 400);
    await request(url, "PUT", { rating: 2, comment: "First" });
    await request(url, "PUT", { rating: 4, comment: "Updated" });
    await request(url, "PUT", { rating: 5, comment: "Nice" }, b);
    const rows = await request(url);
    assert.equal(rows.length, 2);
    assert.ok(rows.some(row => row.author === "Alex" && row.comment === "Updated"));
    assert.equal((await request("/products/" + shirt.id)).rating, 4.5);
    assert.equal((await request("/products?q=cotton&category=clothing")).items[0].reviewCount, 2);
  });

  await t.test("different variants have separate quantities and shared inventory", async () => {
    const item = { productId: shirt.id, size: "M", color: "black" };
    await request("/cart/add", "POST", { ...item, size: "invalid" }, a, 400);
    await request("/cart/add", "POST", item);
    const cart = await request("/cart/add", "POST", { ...item, size: "S" });
    assert.equal(cart.items.length, 2);
    await request("/cart/add", "POST", { ...item, qty: 2 }, a, 409);
    await request("/cart/add", "POST", { ...item, itemId: cart.items[0]._id, qty: 2 });
    const updated = await request("/cart/remove", "POST", { itemId: cart.items[1]._id });
    assert.equal(updated.items.length, 1);
    assert.equal(updated.items[0].qty, 2);
  });

  await t.test("pairings require confirmed purchases by different customers", async () => {
    const other = await Product.findOne({title:"Silk shirt"});
    const pair = {items:[{product:shirt.id},{product:other.id}],status:"Delivered",paymentStatus:"Paid"};
    const path = "/products/" + shirt.id + "/together";
    await Order.create([{...pair,user:a.id},{...pair,user:a.id},{...pair,user:b.id,status:"Cancelled"}]);
    assert.deepEqual(await request(path),[]);
    await Order.create({...pair,user:b.id});
    assert.deepEqual(await request(path),[other.id]);
  });

  await t.test("Buy Now orders only the selected variant and preserves the cart", async () => {
    const { buy } = await request("/cart/buy", "POST", { productId: shirt.id, size: "L", color: "white" });
    await request("/order/review?buy=" + buy, "GET", undefined, b, 409);
    const review = await request("/order/review?buy=" + buy);
    assert.equal(review.total, 100);
    const { orderId } = await request("/order/place-order", "POST", {
      buy, revision: review.revision, expectedTotal: review.total, paymentMethod: "COD",
    });
    const order = await Order.findById(orderId);
    assert.equal(order.items[0].size, "L");
    assert.equal(order.items[0].color, "white");
    const cart = await request("/cart");
    assert.equal(cart.items[0].qty, 2);
    assert.equal(cart.items[0].size, "M");
    assert.equal((await request("/order/review")).total, 200);
  });
});
