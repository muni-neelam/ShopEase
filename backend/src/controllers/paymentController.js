const { Types } = require("mongoose");
const Payment = require("../models/paymentModel");
const { configured } = require("../gateway");

exports.savePayment = async (req, res) => {
  const { method } = req.body;
  if (!["COD", "ONLINE"].includes(method) || Object.keys(req.body).length !== 1)
    return res.status(400).json({ message: "Only a payment method is accepted" });
  if (method === "ONLINE" && !configured())
    return res.status(503).json({ message: "Online payment unavailable" });
  try {
    await Payment.collection.updateOne(
      { user: new Types.ObjectId(req.user.id) },
      { $set: { method }, $unset: { details: "" } }, { upsert: true }
    );
    res.json({ method });
  } catch {
    res.status(500).json({ message: "Failed to save payment preference" });
  }
};

exports.getPayment = async (req, res) => {
  try {
    const payment = await Payment.findOne({ user: req.user.id }).select("method");
    const online = configured();
    res.json({ method: online && payment?.method === "ONLINE" ? "ONLINE" : "COD", online });
  } catch {
    res.status(500).json({ message: "Payment preference unavailable" });
  }
};
