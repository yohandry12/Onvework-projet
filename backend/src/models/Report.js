const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema(
  {
    // L'utilisateur qui fait le signalement
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Le type de contenu signalé (pour l'instant, 'Job')
    contentType: {
      type: String,
      required: true,
      enum: ["Job", "User", "Comment"], // On prévoit pour le futur
      default: "Job",
    },
    // L'ID du contenu signalé
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: "contentType", // Mongoose va dynamiquement lier ce champ au bon modèle
    },
    // La raison du signalement
    reason: {
      type: String,
      required: [true, "La raison du signalement est requise."],
      enum: [
        "Spam",
        "Contenu inapproprié",
        "Informations trompeuses",
        "Fraude / Arnaque",
        "Autre",
      ],
    },
    // Commentaire additionnel de l'utilisateur
    comment: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    // Statut du signalement pour l'admin
    status: {
      type: String,
      enum: ["pending", "reviewed", "resolved", "dismissed"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

// Pour éviter qu'un utilisateur signale plusieurs fois le même contenu
reportSchema.index({ reporter: 1, contentId: 1 }, { unique: true });

module.exports = mongoose.model("Report", reportSchema);
