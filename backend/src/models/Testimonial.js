const mongoose = require("mongoose");

const testimonialSchema = new mongoose.Schema(
  {
    // Qui a écrit le témoignage ?
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Le contenu du témoignage
    content: {
      type: String,
      required: [true, "Un contenu est requis."],
      trim: true,
      minlength: [20, "Le témoignage doit faire au moins 20 caractères."],
      maxlength: [500, "Le témoignage ne peut pas dépasser 500 caractères."],
    },
    // L'admin peut choisir de mettre en avant certains témoignages
    isFeatured: {
      type: Boolean,
      default: false,
    },
    // L'admin doit approuver les témoignages avant qu'ils ne soient publics
    isApproved: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Pour retrouver facilement les témoignages d'un utilisateur
testimonialSchema.index({ author: 1 });

module.exports = mongoose.model("Testimonial", testimonialSchema);
