const express = require("express");
const Testimonial = require("../models/Testimonial");
const { authenticateToken, requireRole } = require("../middleware/auth");

const router = express.Router();

// --- POST /api/testimonials : Soumettre un témoignage ---
// Seuls les utilisateurs connectés (candidats ou clients) peuvent le faire
router.post(
  "/",
  authenticateToken,
  requireRole("candidate", "client"),
  async (req, res) => {
    try {
      const { content } = req.body;
      const authorId = req.user._id;

      // On pourrait limiter le nombre de témoignages par utilisateur si besoin
      const existingTestimonial = await Testimonial.findOne({
        author: authorId,
      });
      if (existingTestimonial) {
        return res
          .status(400)
          .json({ error: "Vous avez déjà soumis un témoignage." });
      }

      const testimonial = new Testimonial({
        author: authorId,
        content: content,
      });

      await testimonial.save();
      // On ne renvoie pas l'objet complet, juste un message de succès.
      // L'admin devra l'approuver.
      res.status(201).json({
        message: "Merci ! Votre témoignage a été soumis pour approbation.",
      });
    } catch (error) {
      res
        .status(500)
        .json({ error: "Erreur lors de la soumission de votre témoignage." });
    }
  }
);

// --- GET /api/testimonials/featured : Obtenir les témoignages à afficher sur la page d'accueil ---
// Route publique, pas besoin d'authentification
router.get("/featured", async (req, res) => {
  try {
    const testimonials = await Testimonial.find({
      isApproved: true,
      isFeatured: true,
    })
      .populate(
        "author",
        "profile.firstName profile.lastName profile.avatar profile.profession role"
      )
      .sort({ createdAt: -1 })
      .limit(6); // On en affiche 6 maximum

    res.json(testimonials);
  } catch (error) {
    res
      .status(500)
      .json({ error: "Erreur lors de la récupération des témoignages." });
  }
});

// --- GET /api/testimonials (pour l'admin) : Obtenir tous les témoignages pour modération ---
router.get("/", authenticateToken, requireRole("admin"), async (req, res) => {
  // Logique pour que l'admin voie tous les témoignages
  const allTestimonials = await Testimonial.find({}).populate(
    "author",
    "profile.firstName"
  );
  res.json(allTestimonials);
});

// --- PATCH /api/testimonials/:id (pour l'admin) : Approuver/Mettre en avant ---
router.patch(
  "/:id",
  authenticateToken,
  requireRole("admin"),
  async (req, res) => {
    // Logique pour que l'admin mette à jour isApproved et isFeatured
    const { isApproved, isFeatured } = req.body;
    const updatedTestimonial = await Testimonial.findByIdAndUpdate(
      req.params.id,
      { isApproved, isFeatured },
      { new: true }
    );
    res.json(updatedTestimonial);
  }
);

module.exports = router;
