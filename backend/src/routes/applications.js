const express = require("express");
const { Application, Job } = require("../models");
const { authenticateToken } = require("../middleware/auth");
const { logger } = require("../utils/logger");

module.exports = function (io) {
  const router = express.Router();

  // PUT /api/applications/:id/status (VERSION CORRIGÉE ET SIMPLIFIÉE)
  router.put("/:id/status", authenticateToken, async (req, res) => {
    try {
      const { id } = req.params; // id de la candidature
      const { status } = req.body;

      // 1. Trouver et mettre à jour l'application directement par son ID.
      const application = await Application.findByIdAndUpdate(
        id,
        { status: status },
        { new: true } // Renvoie le document mis à jour
      );

      if (!application) {
        return res.status(404).json({ error: "Candidature introuvable" });
      }

      // (Optionnel) Récupérer le titre du job pour la notification
      const job = await Job.findById(application.job, "title").lean();

      // --- LOGIQUE DE NOTIFICATION ---
      const candidateId = application.candidate.toString();
      const notificationData = {
        applicationId: application._id,
        status: application.status,
        jobTitle: job?.title || "un de vos jobs",
        jobId: application.job,
        candidateId: candidateId,
      };

      io.to(candidateId).emit("application-updated", notificationData);

      res.json({ success: true, application });
    } catch (err) {
      console.error(err);
      res
        .status(500)
        .json({ success: false, error: "Erreur mise à jour statut" });
    }
  });

  // GET /api/applications/my (VERSION CORRIGÉE ET SIMPLIFIÉE)
  router.get("/my", authenticateToken, async (req, res) => {
    try {
      const userId = req.user._id;

      // 1. Trouver toutes les candidatures de l'utilisateur directement dans la collection Application.
      const userApplications = await Application.find({ candidate: userId })
        .populate({
          path: "job",
          select: "title client", // On ne récupère que le titre et les infos client du job
          populate: {
            // On peuple les infos du client à l'intérieur du job
            path: "client._id",
            model: "User",
            select: "profile.company",
          },
        })
        .sort({ createdAt: -1 });

      res.json(userApplications);
    } catch (error) {
      logger.error(
        "Erreur récupération des candidatures de l'utilisateur:",
        error
      );
      res.status(500).json({
        success: false,
        error: "Erreur lors de la récupération des candidatures",
      });
    }
  });

  return router;
};
