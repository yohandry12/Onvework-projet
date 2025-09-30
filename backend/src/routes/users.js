// routes/users.js

const express = require("express");
const { User } = require("../models");
const { authenticateToken } = require("../middleware/auth");
const { logger } = require("../utils/logger");

module.exports = function (io) {
  const router = express.Router();

  // GET /api/users/search - Rechercher des utilisateurs (par query et/ou par rôle)
  router.get("/search", authenticateToken, async (req, res) => {
    try {
      const { query = "", role, page = 1, limit = 12 } = req.query;

      // Appeler directement la méthode statique qui gère toute la logique
      const searchResult = await User.searchUsers(query, role, page, limit);

      res.json({ success: true, ...searchResult });
    } catch (error) {
      logger.error("Erreur recherche utilisateurs:", error);
      res.status(500).json({
        success: false,
        error: "Erreur lors de la recherche des utilisateurs",
      });
    }
  });

  // GET /api/users/:id/profile - Récupérer le profil public d'un utilisateur
  router.get("/:id/profile", authenticateToken, async (req, res) => {
    try {
      const userIdToView = req.params.id;
      const viewer = req.user; // L'utilisateur qui regarde le profil

      // On utilise 'let' pour pouvoir potentiellement réassigner la variable 'user'
      // avec les données mises à jour après l'incrémentation.
      let user = await User.findById(userIdToView);

      if (!user) {
        return res
          .status(404)
          .json({ success: false, error: "Utilisateur non trouvé" });
      }

      // --- Section de débogage ---
      console.log("\n--- [DÉBOGAGE] Tentative de Vue de Profil ---");
      console.log(
        `[INFO] Visiteur (Viewer): ID=${viewer._id}, Rôle=${viewer.role}`
      );
      console.log(
        `[INFO] Profil Consulté (User): ID=${user._id}, Rôle=${user.role}`
      );

      const isViewerClientOrAdmin =
        viewer.role === "client" || viewer.role === "admin";
      const isViewingAnotherUser =
        viewer._id.toString() !== user._id.toString();
      const isViewedUserCandidate = user.role === "candidate";

      console.log(
        `[CONDITION 1] Le visiteur est un client ou un admin ? --> ${isViewerClientOrAdmin}`
      );
      console.log(
        `[CONDITION 2] Le visiteur regarde un autre profil ? --> ${isViewingAnotherUser}`
      );
      console.log(
        `[CONDITION 3] Le profil consulté est un candidat ? --> ${isViewedUserCandidate}`
      );

      // --- Logique d'incrémentation des vues ---
      if (
        isViewerClientOrAdmin &&
        isViewingAnotherUser &&
        isViewedUserCandidate
      ) {
        console.log(
          "✅ [ACTION] Toutes les conditions sont VRAIES. Lancement de l'incrémentation."
        );

        // On utilise findByIdAndUpdate qui est robuste pour les schémas complexes.
        // On utilise 'await' pour s'assurer que l'opération est terminée.
        const updatedUser = await User.findByIdAndUpdate(
          userIdToView,
          { $inc: { "profile.profileViewCount": 1 } },
          { new: true }
        );

        // Si la mise à jour a réussi, on réassigne notre variable 'user'
        // pour renvoyer la donnée la plus fraîche.
        if (updatedUser) {
          user = updatedUser;
        }

        console.log(
          `✅ [SUCCÈS DB] Compteur incrémenté. Nouvelle valeur : ${user?.profile?.profileViewCount}`
        );
      } else {
        console.log(
          "❌ [ACTION] Une ou plusieurs conditions ne sont pas remplies. Pas d'incrémentation."
        );
      }

      // On renvoie le profil public (avec la valeur mise à jour si elle a été changée)
      const userResponse = user.getPublicProfile();
      res.json({ success: true, user: userResponse });
    } catch (error) {
      logger.error("Erreur récupération profil utilisateur:", {
        message: error.message,
        stack: error.stack,
      });

      if (error.kind === "ObjectId") {
        return res.status(404).json({
          success: false,
          error: "Utilisateur non trouvé (ID invalide)",
        });
      }
      res.status(500).json({
        success: false,
        error: "Erreur lors de la récupération du profil",
      });
    }
  });
  return router;
};
