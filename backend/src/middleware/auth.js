const jwt = require('jsonwebtoken');

const User = require("../models/userModel");
const auth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'No token' });

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(payload.id).select("email sessionVersion role emailVerified");
    if (!user || user.emailVerified === false || user.sessionVersion !== (payload.version ?? 0))
      return res.status(401).json({ message: "Session expired" });
    req.user = { id: user.id, email: user.email, admin: user.role === "admin" && user.emailVerified === true };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

module.exports = auth;



