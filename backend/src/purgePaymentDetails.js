require("dotenv").config();
const mongoose = require("mongoose");
const Payment = require("./models/paymentModel");

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const filter = { details: { $exists: true } };
  if (process.argv[2] !== "--apply") {
    console.log("Legacy payment records:", await Payment.collection.countDocuments(filter));
    return;
  }
  const result = await Payment.collection.updateMany(filter, { $unset: { details: "" } });
  console.log("Payment records cleaned:", result.modifiedCount);
}

run().catch(() => {
  console.error("Payment cleanup failed. Check database access.");
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
