const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const User = require("../src/models/userModel");
const Order = require("../src/models/orderModel");

test("verification, recovery and administrator access", async t => {
  process.env.JWT_ACCESS_SECRET = "isolated-access";
  process.env.JWT_REFRESH_SECRET = "isolated-refresh";
  process.env.STOREFRONT_URL = "http://localhost:5173";
  const emails = [];
  t.mock.method(require("nodemailer"),"createTransport",()=>({
    sendMail: async mail => emails.push(mail)
  }));
  const rs = await MongoMemoryReplSet.create({replSet:{count:1}});
  const app = express();
  app.use(express.json());
  app.use("/auth",require("../src/routes/authRoute"));
  app.use("/admin",require("../src/routes/adminRoute"));
  app.use("/profile",require("../src/routes/profileRoute"));
  const server = app.listen(0,"127.0.0.1");
  t.after(async()=>{
    server.close();
    await mongoose.disconnect();
    await rs.stop();
  });
  await mongoose.connect(rs.getUri());
  async function call(path,body,code=200,token,method=body?"POST":"GET") {
    const res = await fetch("http://127.0.0.1:"+server.address().port+path,{
      method,headers:{"Content-Type":"application/json",Authorization:token?"Bearer "+token:""},
      body:JSON.stringify(body)
    });
    const result = await res.json();
    assert.equal(res.status,code,path+" "+result.message);
    return result;
  }
  async function link(index,path) {
    for(let i=0;i<50 && !emails[index];i++) await new Promise(done=>setTimeout(done,20));
    const url = new URL(emails[index].text.split("\n")[2]);
    assert.equal(url.pathname,path);
    assert.equal(url.origin,process.env.STOREFRONT_URL);
    return url.hash.slice(1);
  }
  const credentials = {email:"buyer@example.org",password:"StrongPass1!"};
  const {user} = await call("/auth/register",{...credentials,name:"Test",role:"admin"},201);
  await call("/auth/login",credentials,403);
  const token = await link(0,"/verify-email");
  await call("/auth/reset-password",{token,password:"OtherPass1!"},400);
  await call("/auth/verify-email",{token});
  await call("/auth/verify-email",{token},400);
  const login = await call("/auth/login",credentials);
  assert.equal(login.user.admin,false);
  await call("/admin/summary",undefined,401);
  await call("/admin/summary",undefined,403,login.accessToken);
  const anonymous = await call("/auth/forgot-password",{email:"unknown@example.org"});
  assert.deepEqual(await call("/auth/forgot-password",{email:credentials.email}),anonymous);
  const expired = await link(1,"/reset-password");
  const profile = await call("/profile",undefined,200,login.accessToken);
  assert.ok(!profile.resetHash && !profile.password && !profile.refreshToken);
  await User.updateOne({_id:user.id},{$set:{resetUntil:new Date(0)}});
  const password = "Replacement2!";
  await call("/auth/reset-password",{token:expired,password},400);
  await call("/auth/forgot-password",{email:credentials.email});
  const reset = await link(2,"/reset-password");
  await call("/auth/reset-password",{token:reset,password:"weak"},400);
  await call("/auth/reset-password",{token:reset,password});
  await call("/auth/reset-password",{token:reset,password},400);
  await call("/profile",undefined,401,login.accessToken);
  await call("/auth/refresh",{refreshToken:login.refreshToken},401);
  await call("/auth/login",credentials,400);
  await User.updateOne({_id:user.id},{$set:{role:"admin"}});
  const admin = await call("/auth/login",{...credentials,password});
  assert.equal(admin.user.admin,true);
  const access = admin.accessToken;
  const product = await call("/admin/products",{title:"Desk",category:"Home",stock:2,price:45},201,access);
  const path = "/admin/products/"+product._id;
  await call(path,{...product,stock:6},200,access,"PUT");
  await call(path,{...product,stock:1},409,access,"PUT");
  assert.equal((await call("/admin/products?low=1",undefined,200,access)).total,0);
  const order = await Order.create({user:user.id,total:45,paymentMethod:"COD",paymentStatus:"Due"});
  const change = (status,code)=>call("/admin/orders/"+order.id,{status},code,access,"PATCH");
  await change("Delivered",409);
  await change("Confirmed",200);
  await change("Shipped",200);
  await change("Delivered",200);
  assert.equal((await Order.findById(order.id)).paymentStatus,"Due");
  assert.equal((await call("/admin/summary",undefined,200,access)).paid,0);
  await Order.create({user:user.id,total:80,paymentStatus:"Paid",status:"Confirmed"});
  await Order.create({user:user.id,total:120,paymentStatus:"Paid",status:"Cancelled"});
  const report = await call("/admin/overview?days=7&threshold=6",undefined,200,access);
  assert.equal(report.current.length,7);
  assert.equal(report.previous.length,7);
  assert.equal(report.current.at(-1).sales,80);
  assert.equal(report.current.at(-1).orders,3);
  assert.equal(report.lowCount,1);
  assert.equal((await call("/admin/orders?q="+order.id.slice(-8),undefined,200,access)).total,1);
  await call("/admin/categories",{from:"home",to:"Furniture"},200,access,"PATCH");
  assert.equal((await call("/admin/categories",undefined,200,access))[0]._id,"furniture");
  const promo = {code:"WELCOME",discount:10,minimum:30};
  await call("/admin/coupons",{...promo,discount:40},400,access);
  const coupon = await call("/admin/coupons",promo,201,access);
  await call("/admin/coupons",promo,409,access);
  const Cart = require("../src/models/cartModel");
  await Cart.create({user:user.id,items:[{product:product._id,qty:1}]});
  const applied = await call("/auth/applyCoupon",{coupon:"welcome"},200,access);
  assert.equal(applied.discount,10);
  await call("/admin/coupons/"+coupon._id,{active:false},200,access,"PATCH");
  await call("/auth/applyCoupon",{coupon:"welcome"},409,access);
  await User.updateOne({_id:user.id},{$set:{role:"customer"}});
  await call("/admin/customers",undefined,403,access);
});
