const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Titre requis"],
      trim: true,
      minlength: [10, "Titre minimum 10 caractères"],
      maxlength: [100, "Titre maximum 100 caractères"],
    },
    // Recommandations après mission
    recommendations: [
      {
        employee: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        employer: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        message: String,
        badge: {
          type: String,
          enum: ["Bronze", "Argent", "Or"],
          default: "Bronze",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    description: {
      type: String,
      required: [true, "Description requise"],
      minlength: [50, "Description minimum 50 caractères"],
      maxlength: [5000, "Description maximum 5000 caractères"],
    },
    category: {
      type: String,
      required: [true, "Catégorie requise"],
      enum: [
        "development",
        "design",
        "marketing",
        "writing",
        "consulting",
        "data",
        "mobile",
        "video",
        "translation",
        "other",
      ],
    },
    type: {
      type: String,
      required: [true, "Type de contrat requis"],
      enum: ["freelance", "contrat", "à temps partiel", "temps plein"],
      default: "freelance",
    },
    budget: {
      min: {
        type: Number,
        required: [true, "Budget minimum requis"],
        min: [1, "Budget minimum doit être positif"],
      },
      max: {
        type: Number,
        required: [true, "Budget maximum requis"],
        min: [1, "Budget maximum doit être positif"],
      },
      currency: {
        type: String,
        enum: ["EUR", "USD", "FCFA"],
        default: "EUR",
      },
    },
    location: {
      type: {
        type: String,
        enum: ["distanciel/télétravail", "présentiel", "hybride"],
        default: "remote",
      },
      city: {
        type: String,
        trim: true,
      },
      country: {
        type: String,
        trim: true,
        default: "France",
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        index: "2dsphere",
      },
    },
    requirements: {
      experience: {
        type: String,
        enum: ["junior", "intermediate", "senior", "expert"],
        default: "intermediate",
      },
      skills: [
        {
          type: String,
          trim: true,
        },
      ],
      languages: [
        {
          type: String,
          trim: true,
        },
      ],
      education: {
        type: String,
        enum: ["none", "high-school", "bachelor", "master", "phd"],
        default: "none",
      },
    },
    client: {
      _id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      name: {
        type: String,
        required: true,
      },
      avatar: String,
      company: String,
      rating: {
        type: Number,
        min: 0,
        max: 5,
        default: 0,
      },
    },
    status: {
      type: String,
      enum: ["pending", "published", "paused", "closed", "filled", "interview"],
      default: "pending",
    },
    applicationCount: {
      type: Number,
      default: 0,
    },
    viewCount: {
      type: Number,
      default: 0,
    },
    deadline: {
      type: Date,
    },
    startDate: {
      type: Date,
    },
    duration: {
      type: String, // "1 month", "3 months", etc.
      trim: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],
    attachments: [
      {
        filename: String,
        originalName: String,
        path: String,
        mimetype: String,
        size: Number,
      },
    ],
    isUrgent: {
      type: Boolean,
      default: false,
    },

    clonedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job", // Il fait référence à une autre mission
      default: null,
      index: true, // Bon pour les performances si on cherche les clones plus tard
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index pour les recherches et performances
jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ category: 1, status: 1 });
jobSchema.index({ "client._id": 1 });
jobSchema.index({ "location.coordinates": "2dsphere" });
jobSchema.index(
  {
    title: "text",
    description: "text",
    "requirements.skills": "text",
    tags: "text",
  },
  {
    weights: {
      title: 10,
      "requirements.skills": 5,
      tags: 3,
      description: 1,
    },
  }
);

// Virtual pour l'URL du job
jobSchema.virtual("url").get(function () {
  return `/jobs/${this._id}`;
});

// Virtual pour vérifier si le job est actif
jobSchema.virtual("isActive").get(function () {
  return (
    this.status === "published" &&
    (!this.deadline || this.deadline > new Date())
  );
});

// Virtual pour le temps restant
jobSchema.virtual("timeRemaining").get(function () {
  if (!this.deadline) return null;
  const now = new Date();
  if (this.deadline <= now) return "Expiré";

  const diff = this.deadline - now;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  if (days > 0) return `${days} jour${days > 1 ? "s" : ""}`;
  if (hours > 0) return `${hours} heure${hours > 1 ? "s" : ""}`;
  return "Moins d'1 heure";
});

// Middleware pre-save pour validation du budget
jobSchema.pre("save", function (next) {
  if (this.budget.max < this.budget.min) {
    return next(
      new Error("Le budget maximum doit être supérieur ou égal au minimum")
    );
  }
  next();
});

// Middleware pre-save pour générer les tags automatiquement
jobSchema.pre("save", function (next) {
  if (
    this.isModified("title") ||
    this.isModified("description") ||
    this.isModified("requirements.skills")
  ) {
    // Générer des tags automatiques basés sur le contenu
    const text = `${this.title} ${
      this.description
    } ${this.requirements.skills.join(" ")}`.toLowerCase();
    const autoTags = [];

    // Tags basés sur les technologies communes
    const techKeywords = {
      react: ["react", "reactjs"],
      nodejs: ["node", "nodejs", "node.js"],
      javascript: ["javascript", "js"],
      python: ["python"],
      design: ["design", "ui", "ux"],
      marketing: ["marketing", "seo", "social"],
    };

    Object.keys(techKeywords).forEach((tag) => {
      if (techKeywords[tag].some((keyword) => text.includes(keyword))) {
        autoTags.push(tag);
      }
    });

    // Combiner avec les tags existants
    this.tags = [...new Set([...this.tags, ...autoTags])];
  }
  next();
});

// Méthode statique pour recherche d'emplois
jobSchema.statics.searchJobs = function (filters = {}) {
  const query = { status: "published" };

  // Filtres de base
  if (filters.category) {
    query.category = filters.category;
  }

  if (filters.type) {
    query.type = filters.type;
  }

  if (filters.location && filters.location !== "remote") {
    if (filters.location === "france") {
      query["location.country"] = "France";
    } else {
      query["location.city"] = new RegExp(filters.location, "i");
    }
  }

  if (filters.remote === true) {
    query["location.type"] = "remote";
  }

  // Budget
  if (filters.minBudget || filters.maxBudget) {
    query["budget.min"] = {};
    if (filters.minBudget) query["budget.min"].$gte = filters.minBudget;
    if (filters.maxBudget) query["budget.max"].$lte = filters.maxBudget;
  }

  // Experience
  if (filters.experience) {
    query["requirements.experience"] = filters.experience;
  }

  // Recherche textuelle
  if (filters.search) {
    query.$text = { $search: filters.search };
  }

  // Date limite
  if (filters.hasDeadline) {
    query.deadline = { $exists: true, $gte: new Date() };
  }

  const sortOptions = {};

  // Tri
  switch (filters.sort) {
    case "budget_desc":
      sortOptions["budget.max"] = -1;
      break;
    case "budget_asc":
      sortOptions["budget.min"] = 1;
      break;
    case "deadline":
      sortOptions.deadline = 1;
      break;
    case "applications":
      sortOptions.applicationCount = -1;
      break;
    default:
      sortOptions.createdAt = -1; // Plus récent en premier
  }

  return this.find(query)
    .sort(sortOptions)
    .populate("client._id", "profile.company profile.avatar profile.location");
};

// Méthode pour incrémenter le compteur de vues
jobSchema.methods.incrementViews = function () {
  this.viewCount++;
  return this.save();
};

// Méthode pour incrémenter le compteur de candidatures
jobSchema.methods.incrementApplications = function () {
  this.applicationCount++;
  return this.save();
};

module.exports = mongoose.model("Job", jobSchema);
