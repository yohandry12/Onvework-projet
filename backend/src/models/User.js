// const mongoose = require("mongoose");
// const bcrypt = require("bcryptjs");

// // --- 1. SCHÉMA DE BASE ---
// // Contient les champs partagés par TOUS les utilisateurs
// const baseUserSchema = new mongoose.Schema(
//   {
//     email: {
//       type: String,
//       required: [true, "Email requis"],
//       unique: true,
//       lowercase: true,
//       match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Email invalide"],
//     },
//     password: {
//       type: String,
//       required: [true, "Mot de passe requis"],
//       minlength: [8, "Mot de passe minimum 8 caractères"],
//       select: false, // Ne pas inclure par défaut
//     },
//     role: {
//       type: String,
//       enum: ["candidate", "client", "admin"],
//       required: true,
//     },
//     settings: {
//       emailNotifications: { type: Boolean, default: true },
//       publicProfile: { type: Boolean, default: true },
//     },
//     emailVerified: { type: Boolean, default: false },
//     emailVerificationToken: String,
//     passwordResetToken: String,
//     passwordResetExpires: Date,
//     lastLogin: Date,
//     isActive: { type: Boolean, default: true },
//   },
//   {
//     timestamps: true,
//     toJSON: { virtuals: true },
//     toObject: { virtuals: true },
//     // Option clé pour les discriminateurs : le champ qui détermine le sous-type
//     discriminatorKey: "role",
//   }
// );

// // --- 2. MÉTHODES ET MIDDLEWARE COMMUNS ---

// // Middleware pre-save pour hasher le mot de passe
// baseUserSchema.pre("save", async function (next) {
//   if (!this.isModified("password")) return next();
//   try {
//     const salt = await bcrypt.genSalt(12);
//     this.password = await bcrypt.hash(this.password, salt);
//     next();
//   } catch (error) {
//     next(error);
//   }
// });

// // Méthode pour vérifier le mot de passe
// baseUserSchema.methods.matchPassword = async function (enteredPassword) {
//   return await bcrypt.compare(enteredPassword, this.password);
// };

// // Méthode pour retourner un profil public sécurisé
// baseUserSchema.methods.getPublicProfile = function () {
//   const userObject = this.toObject();
//   delete userObject.password;
//   delete userObject.emailVerificationToken;
//   delete userObject.passwordResetToken;
//   delete userObject.passwordResetExpires;
//   // Assurez-vous que __v (versionKey) n'est pas non plus renvoyé
//   delete userObject.__v;
//   return userObject;
// };

// // Méthode statique pour la recherche intelligente
// baseUserSchema.statics.searchUsers = async function (
//   query,
//   role = null,
//   page = 1,
//   limit = 12
// ) {
//   const searchQuery = {
//     isActive: true,
//     "settings.publicProfile": true,
//   };

//   if (role) {
//     searchQuery.role = role;
//   }

//   if (query) {
//     const regex = { $regex: query, $options: "i" };
//     const orConditions = [
//       { "profile.firstName": regex },
//       { "profile.lastName": regex },
//     ];

//     switch (role) {
//       case "candidate":
//         orConditions.push({ "profile.profession": regex });
//         orConditions.push({ "profile.skills": regex });
//         break;
//       case "client":
//         orConditions.push({ "profile.company": regex });
//         orConditions.push({ "profile.commercialName": regex });
//         break;
//       default: // Recherche globale si aucun rôle n'est spécifié
//         orConditions.push({ "profile.profession": regex });
//         orConditions.push({ "profile.skills": regex });
//         orConditions.push({ "profile.company": regex });
//         orConditions.push({ "profile.commercialName": regex });
//         break;
//     }
//     searchQuery.$or = orConditions;
//   }

//   const pageNum = parseInt(page, 10);
//   const limitNum = parseInt(limit, 10);
//   const skip = (pageNum - 1) * limitNum;

//   const [users, totalResults] = await Promise.all([
//     this.find(searchQuery).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
//     this.countDocuments(searchQuery),
//   ]);

//   const totalPages = Math.ceil(totalResults / limitNum);

//   return {
//     users: users.map((user) => user.getPublicProfile()),
//     pagination: {
//       currentPage: pageNum,
//       totalPages,
//       totalResults,
//     },
//   };
// };

// // --- 3. CRÉATION DU MODÈLE DE BASE ET DES DISCRIMINATEURS ---

// const User = mongoose.model("User", baseUserSchema);

// // Modèle pour le Candidat
// User.discriminator(
//   "candidate",
//   new mongoose.Schema({
//     profile: {
//       firstName: { type: String, required: true, trim: true },
//       lastName: { type: String, required: true, trim: true },
//       profession: { type: String, trim: true },
//       age: { type: Number, min: 16, max: 100 },
//       avatar: { type: String, default: null },
//       phone: String,
//       location: Object,
//       bio: String,
//       skills: [String],
//       website: String,
//       diplomas: Array,
//       recommendationBadge: { type: String, default: "Aucun" },

//       profileViewCount: {
//         type: Number,
//         default: 0,
//         min: 0,
//       },
//     },
//   })
// );

// // Modèle pour le Client
// User.discriminator(
//   "client",
//   new mongoose.Schema({
//     employerType: {
//       type: String,
//       enum: ["Entreprise formelle", "Startup", "Particulier", "Association"],
//       required: [true, "Type d'employeur requis pour les clients"],
//     },
//     profile: {
//       firstName: { type: String, required: true, trim: true },
//       lastName: { type: String, required: true, trim: true },
//       company: { type: String, trim: true },
//       commercialName: String,
//       phone: String,
//       location: Object,
//       website: String,
//     },
//   })
// );

// // Modèle pour l'Admin
// User.discriminator(
//   "admin",
//   new mongoose.Schema({
//     profile: {
//       firstName: { type: String, required: true },
//       lastName: { type: String, required: true },
//       phone: String,
//     },
//   })
// );

// module.exports = User;

// models/User.js
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// --- 1. SCHÉMA DE BASE ---
const baseUserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Email requis"],
      unique: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Email invalide"],
    },
    password: {
      type: String,
      required: [true, "Mot de passe requis"],
      minlength: [8, "Mot de passe minimum 8 caractères"],
      select: false,
    },
    role: {
      type: String,
      enum: ["candidate", "client", "admin"],
      required: true,
    },
    settings: {
      emailNotifications: { type: Boolean, default: true },
      publicProfile: { type: Boolean, default: true },
    },
    emailVerified: { type: Boolean, default: false },
    emailVerificationToken: String,
    passwordResetToken: String,
    passwordResetExpires: Date,
    lastLogin: Date,
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
    discriminatorKey: "role",
  }
);

// --- 2. MÉTHODES COMMUNES ---
baseUserSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

baseUserSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

baseUserSchema.methods.getPublicProfile = function () {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.emailVerificationToken;
  delete userObject.passwordResetToken;
  delete userObject.passwordResetExpires;
  delete userObject.__v;
  return userObject;
};

baseUserSchema.statics.searchUsers = async function (
  query,
  role = null,
  page = 1,
  limit = 12
) {
  const searchQuery = {
    isActive: true,
    "settings.publicProfile": true,
  };

  if (role) searchQuery.role = role;

  if (query) {
    const regex = { $regex: query, $options: "i" };
    const orConditions = [
      { "profile.firstName": regex },
      { "profile.lastName": regex },
    ];

    switch (role) {
      case "candidate":
        orConditions.push({ "profile.profession": regex });
        orConditions.push({ "profile.skills": regex });
        break;
      case "client":
        orConditions.push({ "profile.company": regex });
        orConditions.push({ "profile.commercialName": regex });
        break;
      default:
        orConditions.push({ "profile.profession": regex });
        orConditions.push({ "profile.skills": regex });
        orConditions.push({ "profile.company": regex });
        orConditions.push({ "profile.commercialName": regex });
        break;
    }
    searchQuery.$or = orConditions;
  }

  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const skip = (pageNum - 1) * limitNum;

  const [users, totalResults] = await Promise.all([
    this.find(searchQuery).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    this.countDocuments(searchQuery),
  ]);

  const totalPages = Math.ceil(totalResults / limitNum);

  return {
    users: users.map((user) => user.getPublicProfile()),
    pagination: {
      currentPage: pageNum,
      totalPages,
      totalResults,
    },
  };
};

// --- 3. CRÉATION DU MODÈLE ET DES DISCRIMINATEURS ---
const User = mongoose.model("User", baseUserSchema);

// --- Sous-schéma pour les candidats ---
const candidateProfileSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    profession: { type: String, trim: true },
    age: { type: Number, min: 16, max: 100 },
    avatar: { type: String, default: null },
    phone: String,
    location: {
      city: String,
      country: String,
    },
    bio: String,
    skills: [String],
    website: String,
    diplomas: [
      {
        type: {
          type: String,
        },
        scan: String,
        validated: { type: Boolean, default: false },
        badge: { type: String, default: "Aucun" },
      },
    ],
    recommendationBadge: { type: String, default: "Aucun" },
    profileViewCount: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

User.discriminator(
  "candidate",
  new mongoose.Schema({
    profile: candidateProfileSchema,
  })
);

// --- Sous-schéma pour les clients ---
User.discriminator(
  "client",
  new mongoose.Schema({
    employerType: {
      type: String,
      enum: ["Entreprise formelle", "Startup", "Particulier", "Association"],
      required: [true, "Type d'employeur requis pour les clients"],
    },
    profile: {
      firstName: { type: String, required: true, trim: true },
      lastName: { type: String, required: true, trim: true },
      company: { type: String, trim: true },
      commercialName: String,
      phone: String,
      location: {
        city: String,
        country: String,
      },
      website: String,
    },
  })
);

// --- Sous-schéma pour les admins ---
User.discriminator(
  "admin",
  new mongoose.Schema({
    profile: {
      firstName: { type: String, required: true },
      lastName: { type: String, required: true },
      phone: String,
    },
  })
);

module.exports = User;
