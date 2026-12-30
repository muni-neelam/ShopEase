const express = require("express");
const router = express.Router();
const { placeOrder, getUserOrders, review, paymentStatus } = require("../controllers/orderController");
const auth = require("../middleware/auth");

router.get("/review", auth, review);
router.get("/payment/:id", auth, paymentStatus);
router.post("/place-order", auth, placeOrder);
router.get("/my-orders", auth, getUserOrders);

module.exports = router;
