const Product = require("../models/productModel");
const Order = require("../models/orderModel");
const User = require("../models/userModel");

const day = 86400000;
const offset = 330 * 60000;
const dateKey = date => new Date(date + offset).toISOString().slice(0,10);
exports.threshold = req => {
  const value = Number(req.query.threshold);
  return Number.isInteger(value) && value>=0 && value<=1000 ? value : 5;
};

async function snapshot(req) {
  const days = [7,30,90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const threshold = exports.threshold(req);
  const end = (Math.floor((Date.now()+offset)/day)+1)*day-offset;
  const start = end-2*days*day;
  const range = {createdAt:{$gte:new Date(start),$lt:new Date(end)}};
  const daily = {$dateToString:{date:"$createdAt",format:"%Y-%m-%d",timezone:"Asia/Kolkata"}};
  const counts = (Model,filter={}) => Model.aggregate([
    {$match:{...range,...filter}},{$group:{_id:daily,count:{$sum:1}}}
  ]);
  const customers = {role:{$ne:"admin"}};
  const low = {stock:{$lte:threshold}};
  const [sales,users,items,customerCount,productCount,alerts,lowCount,recent] = await Promise.all([
    Order.aggregate([{$match:range},{$group:{
      _id:daily,orders:{$sum:1},
      sales:{$sum:{$cond:[{$and:[{$eq:["$paymentStatus","Paid"]},{$ne:["$status","Cancelled"]}]},"$total",0]}}
    }}]),
    counts(User,customers),counts(Product),User.countDocuments(customers),Product.countDocuments(),
    Product.find(low).select("title image stock category").sort({stock:1,_id:1}).limit(4),
    Product.countDocuments(low),
    Order.find({createdAt:{$gte:new Date(end-days*day),$lt:new Date(end)}})
      .select("createdAt status total user").sort({createdAt:-1}).limit(4).populate("user","name")
  ]);
  const index = rows => new Map(rows.map(r=>[r._id,r]));
  const ordersByDate = index(sales), signups = index(users), additions = index(items);
  const rows = Array.from({length:2*days},(_,i)=>{
    const date = dateKey(start+i*day);
    const stats = ordersByDate.get(date);
    return {date,sales:Number((stats?.sales || 0).toFixed(2)),orders:stats?.orders || 0,
      customers:signups.get(date)?.count || 0,products:additions.get(date)?.count || 0};
  });
  return {days,threshold,customerCount,productCount,alerts,lowCount,recent,
    current:rows.slice(days),previous:rows.slice(0,days)};
}

exports.overview = async (req,res) => res.json(await snapshot(req));

const cooldown = new Map();
exports.insights = async (req,res) => {
  if (!process.env.GROQ_API_KEY) return res.status(503).json({message:"Configure Groq to generate insights."});
  const now = Date.now();
  if (cooldown.get(req.user.id)>now) return res.status(429).json({message:"Wait a minute before generating again."});
  cooldown.set(req.user.id,now+60000);
  const {current,previous,lowCount,threshold,days} = await snapshot(req);
  const totals = rows => rows.reduce((sum,row)=>{
    for (const key of ["sales","orders","customers","products"]) sum[key]=(sum[key]||0)+row[key];
    return sum;
  },{});
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions",{
    method:"POST",signal:AbortSignal.timeout(20000),
    headers:{Authorization:"Bearer "+process.env.GROQ_API_KEY,"Content-Type":"application/json"},
    body:JSON.stringify({model:process.env.GROQ_MODEL || "openai/gpt-oss-20b",max_completion_tokens:1500,
      messages:[
        {role:"system",content:"Give three concise plain-text observations and practical actions for this store. Use only provided numbers. Sales are paid non-cancelled INR, orders include all statuses, customers and products count new additions. Compare equal periods. Never infer causes. No markdown."},
        {role:"user",content:JSON.stringify({days,current:totals(current),previous:totals(previous),lowCount,threshold})}
      ]})
  });
  if (!response.ok) return res.status(502).json({message:"Groq is unavailable. Try again later."});
  const text = (await response.json()).choices?.[0]?.message?.content;
  if (!text) return res.status(502).json({message:"No insights returned."});
  res.json({text});
};
