const mongoose = require("mongoose");
require("dotenv").config({ path: "/backend/.env" });
mongoose.set("strictQuery", false);

const User = require("./src/models/User");

(async () => {
  try {
    console.log("MONGO_URI =", process.env.MONGO_URI); // debug
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("✅ Connecté à MongoDB");

    const candidates = await User.find({
      role: "candidate",
      $or: [
        { "profile.profileViewCount": { $exists: false } },
        { "profile.profileViewCount": { $not: { $type: "number" } } },
      ],
    }).lean();

    if (candidates.length === 0) {
      console.log("ℹ️ Aucun candidat à corriger.");
      return process.exit(0);
    }

    console.log(`🔧 ${candidates.length} candidats à corriger...\n`);

    for (const c of candidates) {
      const before = c.profile?.profileViewCount;
      await User.updateOne(
        { _id: c._id },
        { $set: { "profile.profileViewCount": 0 } }
      );
      console.log(
        `✔️  ${c.email || "(pas d'email)"} [${
          c._id
        }] : avant=${before} → après=0`
      );
    }

    console.log("\n✅ Migration terminée.");
    await mongoose.disconnect();
  } catch (err) {
    console.error("❌ Erreur migration:", err);
    process.exit(1);
  }
})();
