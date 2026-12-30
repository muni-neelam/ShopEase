const mongoose = require("mongoose");
const Product = require("../models/productModel");
const Review = require("../models/reviewModel");
const Wishlist = require("../models/wishlistModel");
const Order = require("../models/orderModel");

function endpoint(fn) {
  return async (req, res) => {
    if (req.params.id && !mongoose.isObjectIdOrHexString(req.params.id))
      return res.status(400).json({ message: "Invalid product" });
    try {
      await fn(req, res);
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ message: "Already saved. Refresh to continue." });
      console.error("Catalog request failed", err.name, err.code);
      res.status(500).json({ message: "Catalog unavailable" });
    }
  };
}

async function withRatings(products) {
  const rows = await Review.aggregate([
    { $match: { product: { $in: products.map(p => p._id) } } },
    { $group: { _id: "$product", rating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
  ]);
  const ratings = new Map(rows.map(row => [String(row._id), row]));
  return products.map(product => {
    const row = ratings.get(product.id);
    return { ...product.toObject(), rating: row?.rating ?? null, reviewCount: row?.reviewCount ?? 0 };
  });
}

const sorts = new Map([["low", { price: 1 }], ["high", { price: -1 }],
  ["az", { title: 1 }], ["za", { title: -1 }]]);

exports.getAllProducts = endpoint(async (req, res) => {
  const { q = "", category, sort, min = 0, max = Number.MAX_SAFE_INTEGER } = req.query;
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 12);
  const categories = category === undefined ? [] : [category].flat();
  if (typeof q !== "string" || q.length > 160 || !Number.isSafeInteger(page) || page < 1 ||
      page > 1000000 || !Number.isInteger(limit) || limit < 1 || limit > 48 ||
      !Number.isFinite(+min) || !Number.isFinite(+max) ||
      categories.some(value => typeof value !== "string"))
    return res.status(400).json({ message: "Invalid catalog filters" });

  const filter = { price: { $gte: +min, $lte: +max } };
  if (req.query.stock === "1") filter.stock = { $gt: 0 };
  if (categories.length) filter.category = { $in: categories };
  if (req.user) filter._id = { $in: await Wishlist.distinct("product", { user: req.user.id }) };
  const text = q.replace(/\b(under|below|up to)\s*₹?\s*(\d[\d,]*(?:\.\d+)?)/i, (_, operator, value) => {
    const ceiling = Number(value.replaceAll(",", ""));
    if (operator.toLowerCase() === "up to") filter.price.$lte = Math.min(+max, ceiling);
    else filter.price.$lt = ceiling;
    return "";
  });
  const terms = (text.match(/[\p{L}\p{M}\d]+/gu) || [])
    .filter(term => !/^(show|me|find|please|with|for|a|the|and|in)$/i.test(term));
  if (terms.length) filter.$text = { $search: terms.join(" ") };
  const relevance = filter.$text ? { score: { $meta: "textScore" } } : {};
  const ordering = { ...(sorts.get(sort) || relevance), _id: 1 };
  const [products, total, available, highest] = await Promise.all([
    Product.find(filter, relevance).sort(ordering).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter), Product.distinct("category"),
    Product.findOne().sort({ price: -1 }).select("price"),
  ]);
  res.json({ items: await withRatings(products), total, page, pages: Math.ceil(total / limit),
    categories: available.filter(Boolean).sort(), maxPrice: Math.ceil(highest?.price || 0) });
});

exports.getProductById = endpoint(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product unavailable" });
  res.json((await withRatings([product]))[0]);
});

exports.together = endpoint(async (req, res) => {
  const seed = new mongoose.Types.ObjectId(req.params.id);
  // Count distinct shoppers so one customer's repeated orders cannot create a trend.
  const rows = await Order.aggregate([
    { $match: { "items.product": seed, status: { $in: ["Confirmed", "Shipped", "Delivered"] },
      paymentStatus: { $nin: ["Cancelled", "Awaiting"] }, user: { $ne: null } } },
    { $unwind: "$items" },
    { $match: { "items.product": { $ne: seed } } },
    { $group: { _id: { product: "$items.product", user: "$user" } } },
    { $group: { _id: "$_id.product", count: { $sum: 1 } } },
    { $match: { count: { $gte: 2 } } },
    { $sort: { count: -1, _id: 1 } }, { $limit: 12 }
  ]);
  res.json(rows.map(row => row._id));
});

exports.related = endpoint(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.json([]);
  const candidates = await Product.find({ category: product.category, stock: { $gt: 0 },
    _id: { $ne: product._id } }).limit(48);
  res.json(candidates);
});

exports.wishlist = endpoint(async (req, res) => {
  res.json(await Wishlist.distinct("product", { user: req.user.id }));
});

exports.save = endpoint(async (req, res) => {
  const filter = { user: req.user.id, product: req.params.id };
  if (req.method === "DELETE") await Wishlist.deleteOne(filter);
  else {
    if (!await Product.exists({ _id: filter.product })) return res.sendStatus(404);
    await Wishlist.updateOne(filter, { $setOnInsert: filter }, { upsert: true });
  }
  res.json({ saved: req.method === "PUT" });
});

exports.reviews = endpoint(async (req, res) => {
  const page = Number(req.query.page ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) return res.sendStatus(400);
  const reviews = await Review.find({ product: req.params.id }).sort({ updatedAt: -1, _id: -1 })
    .skip((page - 1) * 5).limit(5).populate("user", "name");
  res.json(reviews.map(({ id, rating, comment, user }) => ({
    id, rating, comment, author: user?.name || "ShopEase customer",
  })));
});

exports.review = endpoint(async (req, res) => {
  const { rating, comment } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
      typeof comment !== "string" || !comment.trim() || comment.length > 1000)
    return res.status(400).json({ message: "Choose 1–5 stars and write a review of up to 1,000 characters." });
  const product = await Product.findById(req.params.id);
  if (!product) return res.sendStatus(404);
  await Review.updateOne({ product: product._id, user: req.user.id },
    { $set: { rating, comment: comment.trim() } }, { upsert: true, runValidators: true });
  res.json((await withRatings([product]))[0]);
});
