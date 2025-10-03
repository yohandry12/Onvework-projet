const express = require("express");
const User = require("../models/User");
const { generateToken, authenticateToken } = require("../middleware/auth");
const { logger } = require("../utils/logger");

const router = express.Router();

// --- FONCTION D'AMORÇAGE POUR L'ADMINISTRATEUR PAR DÉFAUT ---
// Cette fonction s'exécutera une fois au démarrage du serveur pour garantir
// que le compte admin existe.
const createDefaultAdmin = async () => {
  try {
    const adminEmail = process.env.ADMIN_EMAIL || "admin@onvework.com";
    const adminPassword = process.env.ADMIN_PASSWORD || "adminpassword@25";

    const existingAdmin = await User.findOne({ email: adminEmail });

    if (!existingAdmin) {
      const adminData = {
        email: adminEmail,
        password: adminPassword,
        role: "admin",
        profile: {
          firstName: "Admin",
          lastName: "Onvework",
        },
      };
      const admin = new User(adminData);
      await admin.save();
      logger.info("✅ Compte administrateur par défaut créé avec succès.");
      logger.info(`   Email: ${adminEmail}`);
      logger.info(`   Mot de passe: ${adminPassword}`);
    }
  } catch (error) {
    logger.error(
      "❌ Erreur lors de la création du compte admin par défaut:",
      error
    );
  }
};

// On appelle la fonction au moment où le fichier est chargé par Node.js
createDefaultAdmin();

// POST /api/auth/register - Inscription
router.post("/register", async (req, res) => {
  try {
    const { email, password, role = "candidate", ...profileData } = req.body;

    if (
      !email ||
      !password ||
      !profileData.firstName ||
      !profileData.lastName
    ) {
      return res.status(400).json({
        success: false,
        error: "Email, mot de passe, prénom et nom requis",
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Le mot de passe doit contenir au moins 8 caractères",
      });
    }
    if (await User.findOne({ email: email.toLowerCase() })) {
      return res
        .status(400)
        .json({ success: false, error: "Cet email est déjà utilisé" });
    }

    // Préparer les données de base
    const userData = {
      email: email.toLowerCase(),
      password,
      role,
    };

    // Construire le profil et les champs spécifiques au rôle
    switch (role) {
      case "candidate":
        userData.profile = {
          firstName: profileData.firstName,
          lastName: profileData.lastName,
        };
        break;
      case "client":
        // 1. Valider que le type d'employeur est toujours fourni
        if (!profileData.employerType) {
          return res.status(400).json({
            success: false,
            error: "Le type d'employeur est requis pour un client.",
          });
        }

        // 2. Valider que le nom de l'entreprise n'est requis QUE pour une "Entreprise formelle"
        if (
          profileData.employerType === "Entreprise formelle" &&
          !profileData.company
        ) {
          return res.status(400).json({
            success: false,
            error:
              "Le nom de l'entreprise (Raison sociale) est requis pour ce type d'employeur.",
          });
        }

        // 3. Construire le profil du client
        userData.employerType = profileData.employerType;
        userData.profile = {
          firstName: profileData.firstName,
          lastName: profileData.lastName,
          company: profileData.company, // Sera undefined pour les autres, ce qui est OK maintenant
          commercialName: profileData.commercialName,
          phone: profileData.phone,
          location: profileData.location,
        };
        break;
      default:
        return res.status(400).json({ success: false, error: "Rôle invalide" });
    }

    // Mongoose choisira le bon discriminateur en fonction du champ 'role'
    const user = new User(userData);
    await user.save();

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user._id);

    logger.info("Nouvel utilisateur inscrit:", {
      userId: user._id,
      email: user.email,
      role: user.role,
    });

    res.status(201).json({
      success: true,
      message: "Inscription réussie",
      user: user.getPublicProfile(),
      token,
    });
  } catch (error) {
    logger.error("Erreur inscription:", error);
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res
        .status(400)
        .json({ success: false, error: messages.join(", ") });
    }
    res
      .status(500)
      .json({ success: false, error: "Erreur lors de l'inscription" });
  }
});

// POST /api/auth/login - Connexion
router.post("/login", async (req, res) => {
  // Cette route reste inchangée car elle ne dépend que des champs de base
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, error: "Email et mot de passe requis" });
    }

    const user = await User.findOne({
      email: String(email).toLowerCase(),
      isActive: true,
    }).select("+password");
    if (!user || !(await user.matchPassword(password))) {
      return res
        .status(401)
        .json({ success: false, error: "Email ou mot de passe incorrect" });
    }

    const token = generateToken(user._id);
    user.lastLogin = new Date();
    await user.save();

    logger.info("Utilisateur connecté:", {
      userId: user._id,
      email: user.email,
    });

    res.json({
      success: true,
      message: "Connexion réussie",
      user: user.getPublicProfile(),
      token,
    });
  } catch (error) {
    logger.error("Erreur connexion:", error);
    res
      .status(500)
      .json({ success: false, error: "Erreur lors de la connexion" });
  }
});

// --- NOUVELLE ROUTE : POST /api/auth/admin/login ---
router.post("/admin/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Trouver l'utilisateur par email
    const user = await User.findOne({
      email: String(email).toLowerCase(),
    }).select("+password");
    if (!user) {
      return res
        .status(401)
        .json({ success: false, error: "Email ou mot de passe invalide." });
    }

    // 2. Vérifier que l'utilisateur est bien un admin
    if (user.role !== "admin") {
      return res.status(403).json({
        success: false,
        error: "Accès non autorisé à l'espace administration.",
      });
    }

    // 3. Vérifier le mot de passe
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, error: "Email ou mot de passe invalide." });
    }

    // 4. Créer et envoyer le token JWT
    const token = generateToken(user._id);
    user.lastLogin = new Date();
    await user.save();

    logger.info("Administrateur connecté:", { userId: user._id });

    res.json({
      success: true,
      message: "Connexion administrateur réussie",
      user: user.getPublicProfile(),
      token,
    });
  } catch (error) {
    logger.error("Erreur connexion admin:", error);
    res
      .status(500)
      .json({ success: false, error: "Erreur serveur lors de la connexion." });
  }
});

// GET /api/auth/me - Profil utilisateur connecté
router.get("/me", authenticateToken, async (req, res) => {
  try {
    const userResponse = req.user.getPublicProfile();

    res.json({
      success: true,
      user: userResponse,
    });
  } catch (error) {
    logger.error("Erreur récupération profil:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération du profil",
    });
  }
});

// POST /api/auth/logout - Déconnexion
router.post("/logout", authenticateToken, async (req, res) => {
  try {
    // Note: Avec JWT, la déconnexion côté serveur est optionnelle
    // Le token sera invalidé côté client

    logger.info("Utilisateur déconnecté:", {
      userId: req.user._id,
      email: req.user.email,
    });

    res.json({
      success: true,
      message: "Déconnexion réussie",
    });
  } catch (error) {
    logger.error("Erreur déconnexion:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la déconnexion",
    });
  }
});

// PUT /api/auth/profile - Mise à jour du profil
router.put("/profile", authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    const { profile: profileUpdates, employerType } = req.body;

    logger.info("Début de la mise à jour du profil", {
      userId: user._id,
      role: user.role,
      updatesReceived: req.body,
    });

    if (user.role === "candidate") {
      if (
        !user.profile.profession &&
        (!profileUpdates || !profileUpdates.profession)
      ) {
        return res.status(400).json({
          success: false,
          error: "La profession est requise pour finaliser votre profil.",
        });
      }
    }

    // 1. Appliquer les mises à jour du sous-document 'profile'
    if (profileUpdates && typeof profileUpdates === "object") {
      // Itérer sur les clés fournies dans la requête
      Object.keys(profileUpdates).forEach((key) => {
        // Mettre à jour uniquement si la clé existe dans le schéma du profil de l'utilisateur
        // et qu'il ne s'agit pas des diplômes (traités séparément).
        // Cette vérification `key in user.profile` empêche de polluer le profil
        // d'un client avec des champs de candidat et vice-versa.
        if (key in user.profile && key !== "diplomas") {
          user.profile[key] = profileUpdates[key];
        }
      });
    }

    // 2. Traiter les mises à jour spécifiques au rôle
    if (user.role === "client" && employerType) {
      user.employerType = employerType;
    }

    // 3. Traitement spécifique des diplômes UNIQUEMENT pour les candidats
    if (
      user.role === "candidate" &&
      profileUpdates &&
      Array.isArray(profileUpdates.diplomas)
    ) {
      logger.info("Mise à jour des diplômes pour le candidat", {
        userId: user._id,
      });

      user.profile.diplomas = profileUpdates.diplomas
        .filter((d) => d && d.type) // Garder uniquement les diplômes valides avec un type
        .map((d) => ({
          type: d.type,
          scan: null, // On force le scan à null car cette route ne gère pas d'upload de fichier
          validated: false, // La validation doit être un processus séparé
          badge: "Aucun",
        }));
    }

    // 4. Sauvegarder et répondre
    const updatedUser = await user.save();

    logger.info("Profil sauvegardé avec succès", {
      userId: updatedUser._id,
      diplomas_in_db:
        user.role === "candidate" ? updatedUser.profile.diplomas : "N/A",
    });

    res.json({
      success: true,
      message: "Profil mis à jour avec succès",
      user: updatedUser.getPublicProfile(),
    });
  } catch (error) {
    logger.error("Erreur critique lors de la mise à jour du profil:", {
      message: error.message,
      stack: error.stack,
    });
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res
        .status(400)
        .json({ success: false, error: messages.join(", ") });
    }
    res.status(500).json({ success: false, error: "Erreur serveur." });
  }
});

// POST /api/auth/change-password - Changement de mot de passe
router.post("/change-password", authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: "Mot de passe actuel et nouveau mot de passe requis",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Le nouveau mot de passe doit contenir au moins 8 caractères",
      });
    }

    // Récupérer l'utilisateur avec le mot de passe
    const user = await User.findById(req.user._id).select("+password");

    // Vérifier le mot de passe actuel
    const isCurrentPasswordValid = await user.matchPassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        error: "Mot de passe actuel incorrect",
      });
    }

    // Mettre à jour le mot de passe
    user.password = newPassword;
    await user.save();

    logger.info("Mot de passe changé:", { userId: user._id });

    res.json({
      success: true,
      message: "Mot de passe changé avec succès",
    });
  } catch (error) {
    logger.error("Erreur changement mot de passe:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors du changement de mot de passe",
    });
  }
});

module.exports = router;
