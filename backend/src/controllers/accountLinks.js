const { randomBytes, createHash } = require("node:crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/userModel");
const send = require("../utils/sendMail");

const duration = { reset: 15, verify: 60 };
const digest = token => createHash("sha256").update(token).digest("hex");
exports.normalize = value => {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return email.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ? email : "";
};
exports.validPassword = p => typeof p === "string" && p.length >= 8 && Buffer.byteLength(p) <= 72 &&
  /[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p) && /[!@#$%^&*(),.?":{}|<>]/.test(p);

const attempts = new Map();
exports.limit = (req,res,next) => {
  const now = Date.now();
  for (const [ip, entry] of attempts) if (entry.until <= now) attempts.delete(ip);
  const entry = attempts.get(req.ip) || {count:0, until:now + 15*60000};
  attempts.set(req.ip,entry);
  if (++entry.count > 15) return res.status(429).json({message:"Too many requests. Try again in 15 minutes."});
  next();
};

exports.issue = async (email, purpose) => {
  const hash = purpose + "Hash";
  const until = purpose + "Until";
  const minutes = duration[purpose];
  const token = randomBytes(32).toString("hex");
  const filter = {email, $or:[{[until]:null},{[until]:{$lte:new Date(Date.now()+(minutes-1)*60000)}}]};
  if (purpose === "verify") filter.emailVerified = {$ne:true};
  try {
    const user = await User.findOneAndUpdate(filter, {$set:{
      [hash]:digest(token), [until]:new Date(Date.now()+minutes*60000)
    }});
    if (!user) return;
    const path = purpose === "verify" ? "/verify-email" : "/reset-password";
    const url = new URL(path,process.env.STOREFRONT_URL || "http://localhost:5173");
    url.hash = token;
    await send(user.email,purpose,url.href,minutes);
  } catch {
    console.error("Account email failed. Check STOREFRONT_URL and SMTP settings.");
    await User.updateOne({email,[hash]:digest(token)},{$unset:{[hash]:1,[until]:1}}).catch(() => {});
  }
};

exports.request = purpose => [exports.limit, (req,res) => {
  const email = exports.normalize(req.body?.email);
  if (!email) return res.status(400).json({message:"Enter a valid email."});
  exports.issue(email,purpose);
  res.json({message:"If this account is eligible, a link will arrive by email. Check spam or try again in a minute."});
}];

exports.complete = purpose => [exports.limit, async (req,res) => {
  const { token, password } = req.body || {};
  const invalid = () => res.status(400).json({message:"This link is invalid or expired. Request a new link."});
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return invalid();
  const reset = purpose === "reset";
  if (reset && !exports.validPassword(password))
    return res.status(400).json({message:"Use a strong password of at most 72 bytes."});
  try {
    const update = { $set:{emailVerified:true}, $unset:{verifyHash:1,verifyUntil:1} };
    if (reset) {
      update.$set.password = await bcrypt.hash(password,10);
      Object.assign(update.$unset,{resetHash:1,resetUntil:1,refreshToken:1});
      update.$inc = {sessionVersion:1};
    }
    const result = await User.updateOne({
      [purpose+"Hash"]:digest(token), [purpose+"Until"]:{$gt:new Date()}
    },update);
    if (!result.modifiedCount) return invalid();
    res.json({message:reset ? "Password changed. Sign in with your new password." : "Email verified. You can now sign in."});
  } catch {
    res.status(500).json({message:"Please try again later."});
  }
}];
