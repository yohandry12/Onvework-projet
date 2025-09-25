const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: [true, "Job requis"],
    },
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Candidat requis"],
    },
    coverLetter: {
      type: String,
      required: [true, "Lettre de motivation requise"],
      minlength: [50, "Lettre minimum 50 caractères"],
      maxlength: [2000, "Lettre maximum 2000 caractères"],
    },
    availability: {
      startDate: {
        type: Date,
        required: [true, "Date de début requise"],
      },
      hoursPerWeek: {
        type: Number,
        required: [true, "Nombre d'heures par semaine requis"],
        min: [1, "Minimum 1 heure par semaine"],
        max: [40, "Maximum 40 heures par semaine"],
      },
      duration: {
        type: String,
        trim: true,
      },
    },
    proposedRate: {
      amount: {
        type: Number,
        required: [true, "Montant requis"],
        min: [1, "Montant doit être positif"],
      },
      type: {
        type: String,
        enum: ["hourly", "fixed", "daily"],
        required: [true, "Type de tarif requis"],
        default: "hourly",
      },
      currency: {
        type: String,
        enum: ["EUR", "USD", "FCFA"],
        default: "EUR",
      },
    },
    attachments: [
      {
        filename: {
          type: String,
          required: true,
        },
        originalName: {
          type: String,
          required: true,
        },
        path: {
          type: String,
          required: true,
        },
        mimetype: {
          type: String,
          required: true,
        },
        size: {
          type: Number,
          required: true,
        },
        uploadDate: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    status: {
      type: String,
      enum: [
        "pending",
        "reviewed",
        "shortlisted",
        "interviewed",
        "accepted",
        "rejected",
      ],
      default: "pending",
    },
    clientNotes: {
      type: String,
      maxlength: [1000, "Notes maximum 1000 caractères"],
    },
    interview: {
      scheduled: {
        type: Boolean,
        default: false,
      },
      date: Date,
      type: {
        type: String,
        enum: ["phone", "video", "in-person"],
        default: "video",
      },
      notes: String,
    },
    rating: {
      client: {
        score: {
          type: Number,
          min: 1,
          max: 5,
        },
        feedback: String,
      },
      candidate: {
        score: {
          type: Number,
          min: 1,
          max: 5,
        },
        feedback: String,
      },
    },
    communication: [
      {
        type: {
          type: String,
          enum: ["message", "status-change", "interview", "document"],
          required: true,
        },
        from: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        message: String,
        timestamp: {
          type: Date,
          default: Date.now,
        },
        read: {
          type: Boolean,
          default: false,
        },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    withdrawnBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    withdrawnAt: Date,
    withdrawnReason: String,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index composé pour éviter les doublons
applicationSchema.index({ job: 1, candidate: 1 }, { unique: true });

// Index pour les recherches
applicationSchema.index({ status: 1, createdAt: -1 });
applicationSchema.index({ candidate: 1, status: 1 });
applicationSchema.index({ job: 1, status: 1 });
applicationSchema.index({ createdAt: -1 });

// Virtual pour calculer le tarif total estimé
applicationSchema.virtual("estimatedTotal").get(function () {
  if (this.proposedRate.type === "fixed") {
    return this.proposedRate.amount;
  }
  if (this.proposedRate.type === "hourly") {
    // Estimation basée sur 4 semaines par mois
    const weeksPerMonth = 4;
    const estimatedMonths = 1; // Par défaut 1 mois
    return (
      this.proposedRate.amount *
      this.availability.hoursPerWeek *
      weeksPerMonth *
      estimatedMonths
    );
  }
  return 0;
});

// Virtual pour vérifier si l'application est récente (moins de 48h)
applicationSchema.virtual("isRecent").get(function () {
  const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
  return this.createdAt > fortyEightHoursAgo;
});

// Virtual pour obtenir le statut en français
applicationSchema.virtual("statusFr").get(function () {
  const statusMap = {
    pending: "En attente",
    reviewed: "Examinée",
    shortlisted: "Présélectionnée",
    interviewed: "Entretien passé",
    accepted: "Acceptée",
    rejected: "Refusée",
  };
  return statusMap[this.status] || this.status;
});

// Middleware pre-save pour validation de la date de début
applicationSchema.pre("save", function (next) {
  if (this.availability.startDate < new Date()) {
    return next(new Error("La date de début ne peut pas être dans le passé"));
  }
  next();
});

// Middleware pour mettre à jour le compteur d'applications du job
applicationSchema.post("save", async function (doc) {
  try {
    const Job = mongoose.model("Job");
    const count = await mongoose.model("Application").countDocuments({
      job: doc.job,
      status: { $ne: "rejected" },
    });
    await Job.findByIdAndUpdate(doc.job, { applicationCount: count });
  } catch (error) {
    console.error("Erreur mise à jour compteur applications:", error);
  }
});

// Méthode pour changer le statut avec notification
applicationSchema.methods.updateStatus = async function (
  newStatus,
  notes = "",
  userId = null
) {
  const oldStatus = this.status;
  this.status = newStatus;

  if (notes) {
    this.clientNotes = notes;
  }

  // Ajouter à l'historique de communication
  if (userId) {
    this.communication.push({
      type: "status-change",
      from: userId,
      message: `Statut changé de "${oldStatus}" à "${newStatus}"${
        notes ? `. Notes: ${notes}` : ""
      }`,
      timestamp: new Date(),
    });
  }

  await this.save();

  // Ici on pourrait déclencher une notification Socket.IO
  // Ou envoyer un email selon les préférences utilisateur

  return this;
};

// Méthode pour retirer une candidature
applicationSchema.methods.withdraw = async function (
  reason = "",
  userId = null
) {
  this.status = "rejected";
  this.withdrawnBy = userId;
  this.withdrawnAt = new Date();
  this.withdrawnReason = reason;
  this.isActive = false;

  if (userId) {
    this.communication.push({
      type: "status-change",
      from: userId,
      message: `Candidature retirée. Raison: ${reason || "Non spécifiée"}`,
      timestamp: new Date(),
    });
  }

  return this.save();
};

// Méthode statique pour obtenir les applications d'un candidat
applicationSchema.statics.getByCandidate = function (
  candidateId,
  filters = {}
) {
  const query = { candidate: candidateId };

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  }

  return this.find(query)
    .populate("job", "title company budget location status createdAt")
    .sort({ createdAt: -1 });
};

// Méthode statique pour obtenir les applications d'un job
applicationSchema.statics.getByJob = function (jobId, filters = {}) {
  const query = { job: jobId };

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  }

  return this.find(query)
    .populate(
      "candidate",
      "profile.firstName profile.lastName profile.avatar profile.skills profile.location"
    )
    .sort({ createdAt: -1 });
};

// Méthode statique pour statistiques
applicationSchema.statics.getStats = function (filters = {}) {
  const pipeline = [
    { $match: filters },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        avgRate: { $avg: "$proposedRate.amount" },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: "$count" },
        byStatus: {
          $push: {
            status: "$_id",
            count: "$count",
            avgRate: "$avgRate",
          },
        },
      },
    },
  ];

  return this.aggregate(pipeline);
};

module.exports = mongoose.model("Application", applicationSchema);
