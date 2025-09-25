// routes/users.js

const express = require("express");
const { User } = require("../models");
const { authenticateToken } = require("../middleware/auth");
const { logger } = require("../utils/logger");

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
    res
      .status(500)
      .json({
        success: false,
        error: "Erreur lors de la recherche des utilisateurs",
      });
  }
});

// GET /api/users/:id/profile - Récupérer le profil public d'un utilisateur
router.get("/:id/profile", authenticateToken, async (req, res) => {
  try {
    // Cette route n'a pas besoin de changer. findById fonctionne parfaitement avec les discriminateurs.
    const user = await User.findById(req.params.id);

    if (!user || !user.isActive || !user.settings.publicProfile) {
      return res.status(404).json({
        success: false,
        error: "Utilisateur non trouvé ou profil privé",
      });
    }

    res.json({ success: true, user: user.getPublicProfile() });
  } catch (error) {
    logger.error("Erreur récupération profil utilisateur:", error);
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

module.exports = router;
