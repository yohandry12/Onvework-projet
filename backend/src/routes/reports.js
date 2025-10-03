const express = require("express");
const { Report, Job } = require("../models");
const { authenticateToken, requireRole } = require("../middleware/auth");

const router = express.Router();

// --- POST /api/reports : Créer un nouveau signalement ---
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { contentId, contentType, reason, comment } = req.body;
    const reporterId = req.user._id;

    // Validation simple
    if (!contentId || !contentType || !reason) {
      return res
        .status(400)
        .json({ error: "Les informations requises sont manquantes." });
    }

    // Vérifier que le contenu à signaler existe bien (exemple pour une mission)
    if (contentType === "Job") {
      const jobExists = await Job.findById(contentId);
      if (!jobExists) {
        return res.status(404).json({
          error: "La mission que vous essayez de signaler n'existe pas.",
        });
      }
    }

    // Vérifier si l'utilisateur n'a pas déjà signalé ce contenu
    const existingReport = await Report.findOne({
      reporter: reporterId,
      contentId: contentId,
    });
    if (existingReport) {
      return res
        .status(400)
        .json({ error: "Vous avez déjà signalé ce contenu." });
    }

    const report = new Report({
      reporter: reporterId,
      contentId,
      contentType,
      reason,
      comment,
    });

    await report.save();

    res.status(201).json({
      message:
        "Merci. Votre signalement a été envoyé à notre équipe de modération.",
    });
  } catch (error) {
    res.status(500).json({ error: "Erreur lors de l'envoi du signalement." });
  }
});

// --- GET /api/reports (pour l'admin) : Voir tous les signalements ---
router.get("/", authenticateToken, requireRole("admin"), async (req, res) => {
  try {
    const reports = await Report.find({ status: "pending" }) // On n'affiche que ceux en attente par défaut
      .populate("reporter", "profile.firstName email")
      .populate("contentId") // Ceci va peupler les détails du Job, User, etc.
      .sort({ createdAt: -1 });

    res.json(reports);
  } catch (error) {
    res
      .status(500)
      .json({ error: "Erreur lors de la récupération des signalements." });
  }
});

router.patch(
  "/:id",
  authenticateToken,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { status } = req.body;
      const reportId = req.params.id;

      // Validation du statut reçu
      const allowedStatus = ["reviewed", "resolved", "dismissed"];
      if (!status || !allowedStatus.includes(status)) {
        return res
          .status(400)
          .json({ error: "Le statut fourni est invalide." });
      }

      const report = await Report.findById(reportId);
      if (!report) {
        return res.status(404).json({ error: "Signalement non trouvé." });
      }

      // On ne peut pas modifier un signalement qui n'est plus en attente
      if (report.status !== "pending") {
        return res
          .status(400)
          .json({
            error: `Ce signalement a déjà été traité (statut: ${report.status}).`,
          });
      }

      report.status = status;
      await report.save();

      res.json({
        message: `Le statut du signalement a été mis à jour à '${status}'.`,
        report,
      });
    } catch (error) {
      res
        .status(500)
        .json({ error: "Erreur lors de la mise à jour du signalement." });
    }
  }
);

module.exports = router;
