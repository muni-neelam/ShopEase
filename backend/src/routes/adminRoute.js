const router = require("express").Router();
const auth = require("../middleware/auth");
const Product = require("../models/productModel");
const User = require("../models/userModel");
const Order = require("../models/orderModel");

router.use(auth, (req,res,next) => {
  res.set("Cache-Control","no-store");
  if (!req.user.admin) return res.status(403).json({message:"Administrator access required."});
  next();
});

const handle = action => async (req,res) => {
  if (req.params.id && !/^[a-f0-9]{24}$/i.test(req.params.id))
    return res.status(400).json({message:"Invalid record ID."});
  try { await action(req,res); }
  catch { res.status(500).json({message:"Unable to complete this request."}); }
};

router.get("/summary",handle(async (req,res) => {
  const [customers, products, low, orders, paid] = await Promise.all([
    User.countDocuments({role:{$ne:"admin"}}), Product.countDocuments(),
    Product.countDocuments({stock:{$lte:5}}), Order.countDocuments(),
    Order.aggregate([{$match:{paymentStatus:"Paid",status:{$ne:"Cancelled"}}},
      {$group:{_id:null,total:{$sum:"$total"}}}])
  ]);
  res.json({customers,products,low,orders,paid:paid[0]?.total || 0});
}));

const lists = {
  products:[Product,"title category stock price image description colors sizes updatedAt"],
  orders:[Order,"createdAt status total items paymentStatus user"],
  customers:[User,"name email emailVerified createdAt"]
};
for (const [path,[model,fields]] of Object.entries(lists)) {
  router.get("/"+path,handle(async (req,res) => {
    const page = Number(req.query.page || 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 100000)
      return res.status(400).json({message:"Invalid page."});
    const filter = {};
    if (path === "customers") filter.role = {$ne:"admin"};
    if (path === "products" && req.query.low === "1") filter.stock = {$lte:5};
    if (path === "orders" && req.query.status) filter.status = String(req.query.status);
    const term = String(req.query.q || "").trim().slice(0,80);
    if (term && path !== "orders") {
      const pattern = new RegExp(term.replace(/[.*+?^{}()|[\]\\]/g,"\\$&"),"i");
      filter.$or = (path === "customers" ? ["name","email"] : ["title","category"]).map(key => ({[key]:pattern}));
    }
    const query = model.find(filter).select(fields).sort({_id:-1}).skip((page-1)*12).limit(12);
    if (path === "orders") query.populate("user","name email").populate("items.product","title");
    const [items,total] = await Promise.all([query,model.countDocuments(filter)]);
    res.json({items,total,pages:Math.ceil(total/12)});
  }));
}

const save = handle(async (req,res) => {
  const {title,category,stock,price,image="",description="",colors=[],sizes=[],updatedAt} = req.body || {};
  const valid = (value,max) => typeof value === "string" && value.length <= max;
  if (!valid(title,150) || !title.trim() || !valid(category,60) || !category.trim() ||
    !Number.isSafeInteger(stock) || stock < 0 || !Number.isFinite(price) || price <= 0 ||
    !valid(description,4000) || !valid(image,2048) || (image && !/^https?:\/\/\S+$/i.test(image)) ||
    ![colors,sizes].every(list => Array.isArray(list) && list.length <= 50 && list.every(x => valid(x,50) && x.trim())))
    return res.status(400).json({message:"Check product fields, price, stock and image URL."});
  const values = {title:title.trim(),category:category.trim().toLowerCase(),price,stock,image,description,colors,sizes};
  if (!req.params.id) return res.status(201).json(await Product.create(values));
  if (!Number.isFinite(Date.parse(updatedAt))) return res.status(400).json({message:"Missing product version."});
  const item = await Product.findOneAndUpdate({_id:req.params.id,updatedAt},{$set:values},{new:true,runValidators:true});
  if (!item) return res.status(409).json({message:"Product changed. Close the editor and refresh before saving."});
  res.json(item);
});
router.post("/products",save);
router.put("/products/:id",save);

router.patch("/orders/:id",handle(async (req,res) => {
  const previous = new Map([["Confirmed","Pending"],["Shipped","Confirmed"],["Delivered","Shipped"]]);
  const status = req.body?.status;
  if (!previous.has(status)) return res.status(400).json({message:"Invalid order status."});
  const result = await Order.updateOne({_id:req.params.id,status:previous.get(status),
    $or:[{paymentStatus:"Paid"},{paymentMethod:"COD",paymentStatus:"Due"}]},{$set:{status}});
  if (!result.modifiedCount) return res.status(409).json({message:"This order cannot advance. Refresh to check its status."});
  res.json({status});
}));
module.exports = router;
