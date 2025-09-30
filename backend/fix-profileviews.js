const mongoose = require("mongoose");
const { User } = require("./src/models");

async function debugAndFixProfileViews() {
  try {
    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://localhost:27017/overwork"
    );

    console.log("\n========== DIAGNOSTIC PROFILEVIEWCOUNT ==========\n");

    // 1. Vérifier l'utilisateur spécifique
    const userId = "68d5067eb374e48d9d12da6b";
    const user = await User.findById(userId);

    if (!user) {
      console.log("❌ Utilisateur non trouvé avec cet ID");
      return;
    }

    console.log("✅ Utilisateur trouvé:");
    console.log(`   - Email: ${user.email}`);
    console.log(`   - Rôle: ${user.role}`);
    console.log(`   - Profile exists: ${!!user.profile}`);
    console.log(
      `   - profileViewCount exists: ${
        user.profile?.profileViewCount !== undefined
      }`
    );
    console.log(
      `   - profileViewCount value: ${user.profile?.profileViewCount}`
    );

    // 2. Vérifier la structure complète du profil
    console.log("\n📋 Structure du profil:");
    console.log(JSON.stringify(user.profile, null, 2));

    // 3. Test d'incrémentation manuelle
    console.log("\n🔧 Test d'incrémentation...");
    const beforeCount = user.profile?.profileViewCount || 0;

    const updateResult = await User.updateOne(
      { _id: userId },
      { $inc: { "profile.profileViewCount": 1 } }
    );

    console.log("Résultat update:", updateResult);

    // 4. Vérifier après incrémentation
    const userAfter = await User.findById(userId);
    const afterCount = userAfter.profile?.profileViewCount || 0;

    console.log(`\n📊 Compteur AVANT: ${beforeCount}`);
    console.log(`📊 Compteur APRÈS: ${afterCount}`);
    console.log(`📊 Différence: ${afterCount - beforeCount}`);

    if (afterCount === beforeCount) {
      console.log("\n❌ PROBLÈME: Le compteur n'a pas changé!");
      console.log("   Raison possible: Le champ n'existe pas dans le schéma");

      // 5. Solution: Initialiser le champ pour tous les candidats
      console.log("\n🔨 Initialisation du champ pour tous les candidats...");
      const initResult = await User.updateMany(
        {
          role: "candidate",
          "profile.profileViewCount": { $exists: false },
        },
        {
          $set: { "profile.profileViewCount": 0 },
        }
      );

      console.log(`✅ ${initResult.modifiedCount} candidats initialisés`);

      // 6. Réessayer l'incrémentation
      console.log("\n🔄 Nouvelle tentative d'incrémentation...");
      await User.updateOne(
        { _id: userId },
        { $inc: { "profile.profileViewCount": 1 } }
      );

      const userFinal = await User.findById(userId);
      console.log(`📊 Compteur FINAL: ${userFinal.profile?.profileViewCount}`);
    } else {
      console.log("\n✅ SUCCESS: L'incrémentation fonctionne correctement!");
    }

    // 7. Afficher tous les candidats avec leurs compteurs
    console.log("\n📋 Liste de tous les candidats:");
    const allCandidates = await User.find({ role: "candidate" }).select(
      "email profile.firstName profile.lastName profile.profileViewCount"
    );

    allCandidates.forEach((candidate) => {
      console.log(
        `   - ${candidate.email}: ${
          candidate.profile?.profileViewCount || 0
        } vues`
      );
    });

    console.log("\n========== FIN DU DIAGNOSTIC ==========\n");
  } catch (error) {
    console.error("Erreur:", error);
  } finally {
    await mongoose.connection.close();
  }
}

// Exécuter le script
debugAndFixProfileViews();
