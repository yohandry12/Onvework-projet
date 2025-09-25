const express = require("express");
const { Job } = require("../models"); // Nous n'avons besoin que du modèle Job
const mongoose = require("mongoose"); // IMPORTANT : Il faut importer mongoose
const { authenticateToken } = require("../middleware/auth");
const router = express.Router();

// GET /api/dashboard/stats
router.get("/stats", authenticateToken, async (req, res) => {
  try {
    let stats = {};
    const userId = req.user._id;

    // --- LOGIQUE POUR LE CANDIDAT (CORRIGÉE POUR UTILISER LE MODÈLE JOB) ---
    if (req.user.role === "candidate") {
      const candidateStats = await Job.aggregate([
        // Étape 1 : Filtrer pour ne garder que les jobs où le candidat a postulé.
        // C'est une optimisation pour ne pas traiter toute la collection.
        {
          $match: { "applications.candidate": mongoose.Types.ObjectId(userId) },
        },

        // Étape 2 : "Dérouler" le tableau de candidatures.
        // Chaque candidature devient un document à part entière pour l'analyse.
        { $unwind: "$applications" },

        // Étape 3 : Re-filtrer pour ne garder que les candidatures de l'utilisateur actuel.
        {
          $match: { "applications.candidate": mongoose.Types.ObjectId(userId) },
        },

        // Étape 4 : Grouper tous les résultats et faire les calculs.
        {
          $group: {
            _id: null, // On groupe tout en un seul document de résultat
            totalApplications: { $sum: 1 },
            pendingApplications: {
              $sum: {
                $cond: [{ $eq: ["$applications.status", "pending"] }, 1, 0],
              },
            },
            acceptedApplications: {
              $sum: {
                $cond: [{ $eq: ["$applications.status", "accepted"] }, 1, 0],
              },
            },
            rejectedApplications: {
              $sum: {
                $cond: [{ $eq: ["$applications.status", "rejected"] }, 1, 0],
              },
            },
          },
        },
      ]);

      // Le résultat de l'agrégation est un tableau. S'il est vide, le candidat n'a postulé nulle part.
      if (candidateStats.length > 0) {
        stats = {
          totalApplications: candidateStats[0].totalApplications || 0,
          pendingApplications: candidateStats[0].pendingApplications || 0,
          acceptedApplications: candidateStats[0].acceptedApplications || 0,
          rejectedApplications: candidateStats[0].rejectedApplications || 0,
          interviewsScheduled: 0, // Ce statut n'existe pas dans votre modèle Job, on le laisse à 0
          profileViews: 0, // Ceci nécessite une autre logique de suivi
        };
      } else {
        // Si aucune candidature trouvée, on retourne des zéros.
        stats = {
          totalApplications: 0,
          pendingApplications: 0,
          acceptedApplications: 0,
          rejectedApplications: 0,
          interviewsScheduled: 0,
          profileViews: 0,
        };
      }

      // --- LOGIQUE POUR LE CLIENT (INCHANGÉE, ELLE EST DÉJÀ CORRECTE) ---
    } else if (req.user.role === "client") {
      const clientJobs = await Job.find({ "client._id": userId });

      if (!clientJobs || clientJobs.length === 0) {
        stats = {
          activeJobs: 0,
          totalApplications: 0,
          pendingApplications: 0,
          hiredCandidates: 0,
          jobViews: 0,
        };
      } else {
        const aggregatedStats = clientJobs.reduce(
          (acc, job) => {
            if (job.status === "published") acc.activeJobs += 1;
            acc.jobViews += job.viewCount || 0;
            if (job.applications && job.applications.length > 0) {
              acc.totalApplications += job.applications.length;
              job.applications.forEach((app) => {
                if (app.status === "pending") acc.pendingApplications += 1;
                else if (app.status === "accepted") acc.hiredCandidates += 1;
              });
            }
            return acc;
          },
          {
            activeJobs: 0,
            totalApplications: 0,
            pendingApplications: 0,
            hiredCandidates: 0,
            jobViews: 0,
          }
        );
        stats = aggregatedStats;
      }
    }

    res.json({ success: true, stats });
  } catch (error) {
    console.error("Erreur chargement stats dashboard:", error);
    res
      .status(500)
      .json({ success: false, error: "Erreur chargement des statistiques" });
  }
});

module.exports = router;
