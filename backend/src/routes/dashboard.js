const express = require("express");
const { Job, User, Application } = require("../models"); // Nous n'avons besoin que du modèle Job
const mongoose = require("mongoose"); // IMPORTANT : Il faut importer mongoose
const { authenticateToken } = require("../middleware/auth");
const { logger } = require("../utils/logger");
module.exports = function (io) {
  const router = express.Router();
  // GET /api/dashboard/stats
  router.get("/stats", authenticateToken, async (req, res) => {
    try {
      const userId = new mongoose.Types.ObjectId(req.user._id);
      let stats = {};

      // --- LOGIQUE POUR LE CANDIDAT ---
      if (req.user.role === "candidate") {
        const [
          appStatsByStatus,
          completedJobsResult, // <-- AJOUT : Variable pour le résultat
          freshUser,
        ] = await Promise.all([
          // Requête 1: Compter les candidatures par statut (inchangée)
          Application.aggregate([
            { $match: { candidate: userId } },
            { $group: { _id: "$status", count: { $sum: 1 } } },
          ]),

          // REQUÊTE 2 (NOUVEAU) : Compter les missions terminées par le candidat
          Application.aggregate([
            // Étape A: Trouver toutes les candidatures ACCEPTÉES du candidat
            { $match: { candidate: userId, status: "accepted" } },
            // Étape B: Faire une jointure avec la collection 'jobs'
            {
              $lookup: {
                from: "jobs", // Le nom de la collection des missions
                localField: "job",
                foreignField: "_id",
                as: "jobDetails",
              },
            },
            // Étape C: Ne garder que les résultats où la mission est 'filled'
            { $match: { "jobDetails.status": "filled" } },
            // Étape D: Compter le nombre de documents restants
            { $count: "completedCount" },
          ]),

          // Requête 3: Récupérer le nombre de vues du profil (inchangée)
          User.findById(userId).select("profile.profileViewCount"),
        ]);

        if (!freshUser) {
          return res
            .status(404)
            .json({ success: false, error: "Utilisateur non trouvé" });
        }

        const statsMap = appStatsByStatus.reduce((acc, current) => {
          acc[current._id] = current.count;
          return acc;
        }, {});

        const profileViewCount = freshUser.profile?.profileViewCount || 0;

        // On récupère le résultat de notre nouvelle agrégation
        const completedJobsCount = completedJobsResult[0]?.completedCount || 0;

        stats = {
          totalApplications: Object.values(statsMap).reduce((s, c) => s + c, 0),
          pendingApplications: statsMap.pending || 0,
          acceptedApplications: statsMap.accepted || 0,
          rejectedApplications: statsMap.rejected || 0,
          interviewsScheduled: statsMap.interview || 0,
          profileViews: profileViewCount,
          completedJobs: completedJobsCount,
        };

        logger.info("Stats candidat calculées:", {
          userId: userId.toString(),
          profileViews: profileViewCount,
          statsCalculated: stats,
        });
      }

      // --- LOGIQUE POUR LE CLIENT ---
      // else if (req.user.role === "client") {
      //   // On lance plusieurs requêtes en parallèle pour la performance
      //   const [jobStats, applicationStats] = await Promise.all([
      //     // Requête 1: Compter les offres actives et les vues
      //     Job.aggregate([
      //       { $match: { "client._id": userId } },
      //       {
      //         $group: {
      //           _id: null,
      //           activeJobs: {
      //             $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] },
      //           },
      //           jobViews: { $sum: "$viewCount" },
      //         },
      //       },
      //     ]),

      //     // Requête 2: Compter les candidatures et leurs statuts
      //     Application.aggregate([
      //       { $match: { client: userId } },
      //       {
      //         $group: {
      //           _id: "$status",
      //           count: { $sum: 1 },
      //         },
      //       },
      //     ]),
      //   ]);

      //   // On traite les résultats de la requête des candidatures
      //   const appStatsMap = applicationStats.reduce((acc, current) => {
      //     acc[current._id] = current.count;
      //     return acc;
      //   }, {});

      //   // On construit l'objet de statistiques final
      //   stats = {
      //     activeJobs: jobStats[0]?.activeJobs || 0,
      //     jobViews: jobStats[0]?.jobViews || 0,
      //     totalApplications: Object.values(appStatsMap).reduce(
      //       (sum, count) => sum + count,
      //       0
      //     ),
      //     pendingApplications: appStatsMap.pending || 0,
      //     hiredCandidates: appStatsMap.accepted || 0, // 'accepted' correspond à embauché
      //     // Vous pouvez ajouter d'autres statuts si besoin
      //     interviewsScheduled: appStatsMap.interview || 0,
      //   };
      // }
      else if (req.user.role === "client") {
        const [
          totalJobs, // Compte total des missions
          completedJobsCount,
          jobAggregation, // Pour agréger les vues
          applicationStats, // Pour les stats des candidatures
        ] = await Promise.all([
          // REQUÊTE 1 (CHANGEMENT CLÉ) : Compter simplement toutes les missions du client.
          Job.countDocuments({ "client._id": userId }),

          // REQUÊTE 2 (NOUVEAU) : Compter uniquement les missions terminées
          Job.countDocuments({ "client._id": userId, status: "filled" }),

          // REQUÊTE 2 : Agréger le nombre total de vues sur toutes les missions.
          Job.aggregate([
            { $match: { "client._id": userId } },
            { $group: { _id: null, totalViews: { $sum: "$viewCount" } } },
          ]),

          // REQUÊTE 3 : Agréger les statuts des candidatures (inchangée).
          Application.aggregate([
            { $match: { client: userId } },
            { $group: { _id: "$status", count: { $sum: 1 } } },
          ]),
        ]);

        const appStatsMap = applicationStats.reduce((acc, current) => {
          acc[current._id] = current.count;
          return acc;
        }, {});

        // On construit l'objet de statistiques final avec les bonnes données.
        stats = {
          // "activeJobs" est renommé sémantiquement en "totalJobs"
          // pour mieux correspondre à ce qu'on affiche.
          activeJobs: totalJobs, // <-- Utilise le nouveau décompte simple et correct.
          completedJobs: completedJobsCount,
          jobViews: jobAggregation[0]?.totalViews || 0,
          totalApplications: Object.values(appStatsMap).reduce(
            (s, c) => s + c,
            0
          ),
          pendingApplications: appStatsMap.pending || 0,
          hiredCandidates: appStatsMap.accepted || 0,
          interviewsScheduled: appStatsMap.interview || 0,
        };
      }

      // --- LOGIQUE POUR L'ADMINISTRATEUR ---
      else if (req.user.role === "admin") {
        const [totalUsers, totalJobs, totalApplicationsResult, activeUsers] =
          await Promise.all([
            User.countDocuments(),
            Job.countDocuments(),
            Job.aggregate([{ $unwind: "$applications" }, { $count: "total" }]),
            User.countDocuments({
              lastLogin: { $gte: new Date(new Date() - 24 * 60 * 60 * 1000) },
            }),
          ]);

        stats = {
          totalUsers: totalUsers || 0,
          totalJobs: totalJobs || 0,
          totalApplications: totalApplicationsResult[0]?.total || 0,
          activeUsers: activeUsers || 0,
          monthlyGrowth: 15, // A calculer
        };
      }

      res.json({ success: true, stats });
    } catch (error) {
      logger.error("Erreur chargement stats dashboard:", {
        message: error.message,
        stack: error.stack,
        userId: req.user?._id,
      });
      res.status(500).json({
        success: false,
        error: "Erreur lors du chargement des statistiques",
      });
    }
  });
  return router;
};
