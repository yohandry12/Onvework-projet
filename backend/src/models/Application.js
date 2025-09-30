const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: [true, "L'offre d'emploi est requise"],
      index: true,
    },
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Le candidat est requis"],
      index: true,
    },
    client: {
      // On stocke une référence au client pour des requêtes plus simples
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Le client est requis"],
      index: true,
    },
    coverLetter: {
      type: String,
      required: [true, "Une lettre de motivation est requise"],
      minlength: [
        50,
        "La lettre de motivation doit contenir au moins 50 caractères",
      ],
      maxlength: [
        2500,
        "La lettre de motivation ne peut pas dépasser 2500 caractères",
      ],
    },

    // Les pièces jointes sont cruciales pour un CV, portfolio, etc.
    attachments: [
      {
        filename: { type: String, required: true },
        originalName: { type: String, required: true },
        path: { type: String, required: true }, // URL Cloudinary par exemple
        mimetype: { type: String, required: true },
        size: { type: Number, required: true },
      },
    ],
    status: {
      type: String,
      enum: [
        "pending", // En attente d'examen par le client
        "reviewed", // Le client a vu la candidature
        "accepted", // Offre acceptée
        "rejected", // Candidature refusée
        "withdrawn", // Retirée par le candidat
      ],
      default: "pending",
      index: true,
    },
    // Un simple champ pour les notes du client, plus flexible
    clientNotes: {
      type: String,
      trim: true,
    },
    // Historique des événements de la candidature (plus simple que 'communication')
    history: [
      {
        event: {
          type: String,
          enum: [
            "created",
            "status_changed",
            "interview_scheduled",
            "note_added",
          ],
          required: true,
        },
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // Qui a fait l'action
        details: String, // ex: "Statut changé de 'pending' à 'reviewed'"
        timestamp: { type: Date, default: Date.now },
      },
    ],
    // Raison du retrait (si status === 'withdrawn')
    withdrawnReason: String,
  },
  {
    timestamps: true, // Ajoute createdAt et updatedAt
  }
);

// Index composé pour s'assurer qu'un candidat ne postule qu'une fois à une offre
applicationSchema.index({ job: 1, candidate: 1 }, { unique: true });

// Middleware pre-save pour ajouter un événement de création à l'historique
applicationSchema.pre("save", function (next) {
  // On ajoute l'événement "created" uniquement si le document est nouveau
  if (this.isNew) {
    this.history.push({
      event: "created",
      user: this.candidate,
      details: "Candidature soumise.",
    });
  }
  next();
});

// Middleware post-save pour mettre à jour le compteur sur le modèle Job
// (Cette logique est bonne, on la garde)
applicationSchema.post("save", async function (doc, next) {
  try {
    // On s'assure de requérir le modèle ici pour éviter les problèmes de dépendances circulaires
    const Job = mongoose.model("Job");
    const count = await mongoose
      .model("Application")
      .countDocuments({ job: doc.job });
    await Job.findByIdAndUpdate(doc.job, { applicationCount: count });
  } catch (error) {
    console.error(
      "Erreur lors de la mise à jour du compteur d'applications:",
      error
    );
  }
  next();
});

module.exports = mongoose.model("Application", applicationSchema);
