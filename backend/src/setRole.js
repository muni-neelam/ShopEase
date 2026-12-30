require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/userModel");

async function main() {
  const [, , email, role] = process.argv;
  if (!email || !["admin", "customer"].includes(role))
    throw Error("Usage: npm run role -- email@example.com admin|customer");
  await mongoose.connect(process.env.MONGO_URI);
  const result = await User.updateOne(
    { email: email.trim().toLowerCase(), emailVerified: true },
    {
      $set: { role },
      $inc: { sessionVersion: 1 },
      $unset: { refreshToken: 1, resetHash: 1, resetUntil: 1 },
    },
  );
  if (!result.matchedCount)
    throw Error("No verified account matches that email.");
  console.log("Role updated. Sign in again.");
}
main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
