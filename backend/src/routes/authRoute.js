const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");

const {
  uploadImage,
  applyCoupon,
  register,
  login,
  refresh,
  logout,
} = require("../controllers/authController");

router.post("/uploadImage", auth, uploadImage); 
router.post("/applyCoupon", auth, applyCoupon);
const links = require("../controllers/accountLinks");
router.post("/register", links.limit, register);
router.post("/login", login);
router.post("/refresh", refresh);
router.post("/logout", auth, logout);
router.post("/forgot-password", links.request("reset"));
router.post("/resend-verification", links.request("verify"));
router.post("/verify-email", links.complete("verify"));
router.post("/reset-password", links.complete("reset"));

module.exports = router;
