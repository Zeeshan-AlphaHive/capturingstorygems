require("dotenv").config();
const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
const mongoose = require("mongoose");
const User = require("../src/models/user");
const Subscription = require("../src/models/subscription");

const email = (process.argv[2] || "").trim().toLowerCase();

if (!email) {
  console.error("Usage: node scripts/expire-user-plan.js <email>");
  process.exit(1);
}

(async () => {
  await mongoose.connect(process.env.MONGODB_URL);

  const user = await User.findOne({ email }).lean();
  if (!user) {
    console.error("User not found:", email);
    await mongoose.disconnect();
    process.exit(1);
  }

  const before = await Subscription.find({ userId: user._id }).lean();
  console.log("Before:", {
    userId: String(user._id),
    email: user.email,
    subscriptions: before.map((s) => ({
      id: String(s._id),
      status: s.status,
      expiryDate: s.expiryDate,
      storiesCreated: s.storiesCreated,
      storiesAllowed: s.storiesAllowed,
    })),
  });

  const expired = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const result = await Subscription.updateMany(
    { userId: user._id },
    { $set: { expiryDate: expired, status: "expired" } }
  );

  const after = await Subscription.find({ userId: user._id }).lean();
  console.log("Updated:", result.modifiedCount);
  console.log("After:", {
    subscriptions: after.map((s) => ({
      id: String(s._id),
      status: s.status,
      expiryDate: s.expiryDate,
    })),
  });

  await mongoose.disconnect();
})().catch(async (err) => {
  console.error(err);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
