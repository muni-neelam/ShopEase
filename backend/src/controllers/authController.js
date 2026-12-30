const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const User = require("../models/userModel");
const { createAccessToken, createRefreshToken } = require("../utils/token");
const links = require("./accountLinks");

const upload = multer();

// Upload image
exports.uploadImage = [
  upload.single("uploadImage"),
  async (req, res) => {
    try {
      const userId = req.user.id;
      const file = req.file;

      if (!file) return res.status(400).json({ error: "No file provided" });

      const base64Image = `data:${file.mimetype};base64,${file.buffer.toString(
        "base64"
      )}`;

      const updatedUser = await User.findByIdAndUpdate(
        userId,
        { image: base64Image },
        { new: true }
      );

      res.json({ updatedImage: updatedUser.image, message: "Image updated successfully" } );
    } catch (err) {
      console.log(err);
      res.status(500).json({ error: "Upload failed" });
    }
  },
];

exports.applyCoupon = require("./orderController").applyCoupon;

// Register
exports.register = async (req, res) => {
  try {
    const { name, password } = req.body;
    const email = links.normalize(req.body.email);

    if (!email || typeof name !== "string" || !name.trim() || !links.validPassword(password))
      return res.status(400).json({ message: "Check your name, email and password (maximum 72 bytes)." });

    const existing = await User.findOne({ email });
    if (existing)
      return res.status(400).json({ message: "User already exists" });

    const hash = await bcrypt.hash(password, 10);

    const user = new User({
      name,
      email,
      password: hash,
      emailVerified: false,
    });

    await user.save();

    links.issue(email, "verify");

    res.status(201).json({
      message: "User registered successfully",
      user: { id: user._id, name: user.name, email: user.email },
    });

  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};


// Login
exports.login = async (req, res) => {
  try {
    const email = links.normalize(req.body.email);
    const { password } = req.body;
    if (!email || typeof password !== "string" || !password)
      return res.status(400).json({ message: "Email and Password required" });

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });
    if (user.emailVerified === false)
      return res.status(403).json({ message: "Verify your email before signing in." });

    const accessToken = createAccessToken(user);
    const refreshToken = createRefreshToken(user);
    user.refreshToken = refreshToken;
    await user.save();

    res.json({
      accessToken,
      refreshToken,
      user: { id: user._id, name: user.name, email: user.email, image: user.image,
        admin: user.role === "admin" && user.emailVerified === true, emailVerified: !!user.emailVerified },
      message: "Login successful",
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// Refresh Token
exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken)
      return res.status(400).json({ message: "No refresh token" });

    const payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(payload.id);
    if (!user || user.refreshToken !== refreshToken || user.sessionVersion !== (payload.version ?? 0))
      return res.status(401).json({ message: "Invalid refresh token" });

    const newAccess = createAccessToken(user);
    const newRefresh = createRefreshToken(user);
    user.refreshToken = newRefresh;
    await user.save();

    res.json({ accessToken: newAccess, refreshToken: newRefresh });
  } catch (err) {
    res.status(401).json({ message: "Invalid refresh token" });
  }
};

// Logout
exports.logout = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { $unset: { refreshToken: 1 } });
    res.json({ message: "Logged out" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
