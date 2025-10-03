const express = require("express");
const { Job, User, Application } = require("../models");
const { authenticateToken, requireRole } = require("../middleware/auth");
const { logger } = require("../utils/logger");
const multer = require("multer");
const upload = require("../middleware/upload");
module.exports = function (io) {
  const router = express.Router();

  // GET /api/jobs - Remplacée par une version gérant la recherche, le filtrage et la pagination.

  // router.get("/", async (req, res) => {
  //   try {
  //     const {
  //       search,
  //       category,
  //       experienceLevel, // Nouveau
  //       projectType, // Nouveau
  //       minBudget, // Nouveau
  //       maxBudget, // Nouveau
  //       page = 1,
  //       limit = 10,
  //     } = req.query;

  //     const pageNumber = parseInt(page, 10);
  //     const limitNumber = parseInt(limit, 10);
  //     const skip = (pageNumber - 1) * limitNumber;

  //     // --- CONSTRUCTION DE LA PIPELINE D'AGRÉGATION ---
  //     const pipeline = [];

  //     // Étape 1: Filtrage initial
  //     const oneMonthAgo = new Date();
  //     oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
  //     const matchStage = {
  //       $match: {
  //         $or: [
  //           { status: "published" },
  //           { status: "filled", updatedAt: { $gte: oneMonthAgo } },
  //         ],
  //       },
  //     };
  //     if (search) {
  //       // Pour la recherche plein texte, on doit l'intégrer différemment
  //       // Assurons-nous que l'index texte existe sur votre schéma Job
  //       matchStage.$match.$text = { $search: search };
  //     }
  //     if (category) {
  //       matchStage.$match.category = { $in: category.split(",") };
  //     }
  //     if (experienceLevel) {
  //       matchStage.$match["requirements.experience"] = {
  //         $in: experienceLevel.split(","),
  //       };
  //     }
  //     pipeline.push(matchStage);

  //     // Étape 2: Jointure avec la collection 'applications' pour compter
  //     pipeline.push({
  //       $lookup: {
  //         from: "applications",
  //         localField: "_id",
  //         foreignField: "job",
  //         as: "jobApplications",
  //       },
  //     });

  //     // Étape 3: Ajouter le champ 'applicationCount' dynamiquement
  //     pipeline.push({
  //       $addFields: {
  //         applicationCount: { $size: "$jobApplications" },
  //       },
  //     });

  //     // Étape 4: Supprimer le champ de jointure qui est lourd et inutile
  //     pipeline.push({
  //       $project: {
  //         jobApplications: 0,
  //       },
  //     });

  //     // Étape 5: Gérer le tri
  //     pipeline.push({ $sort: { createdAt: -1 } });

  //     // Pour compter le total, on a besoin d'une pipeline séparée sans la pagination
  //     const countPipeline = [...pipeline, { $count: "totalResults" }];

  //     // On ajoute la pagination à la pipeline principale (maintenant 'skip' est défini)
  //     pipeline.push({ $skip: skip });
  //     pipeline.push({ $limit: limitNumber });

  //     // Exécution des deux pipelines en parallèle
  //     const [results, totalCountResult] = await Promise.all([
  //       Job.aggregate(pipeline),
  //       Job.aggregate(countPipeline),
  //     ]);

  //     const totalResults = totalCountResult[0]?.totalResults || 0;

  //     res.json({ jobs: results, totalResults });
  //   } catch (error) {
  //     // Log de l'erreur complète pour un meilleur débogage
  //     logger.error("Erreur chargement jobs:", {
  //       message: error.message,
  //       stack: error.stack,
  //       service: "overwork-api",
  //     });
  //     res
  //       .status(500)
  //       .json({ success: false, error: "Erreur chargement des missions" });
  //   }
  // });

  router.get("/", async (req, res) => {
    try {
      const {
        search,
        category,
        experienceLevel,
        page = 1,
        limit = 10,
      } = req.query;

      const pageNumber = parseInt(page, 10);
      const limitNumber = parseInt(limit, 10);
      const skip = (pageNumber - 1) * limitNumber;

      const pipeline = [];

      // Étape 1: Filtrage initial (inchangée)
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const matchStage = {
        $match: {
          $or: [
            { status: "published" },
            { status: "filled", updatedAt: { $gte: oneMonthAgo } },
          ],
        },
      };
      if (search) {
        matchStage.$match.$text = { $search: search };
      }
      if (category) {
        matchStage.$match.category = { $in: category.split(",") };
      }
      if (experienceLevel) {
        matchStage.$match["requirements.experience"] = {
          $in: experienceLevel.split(","),
        };
      }
      pipeline.push(matchStage);

      // --- CORRECTION : Les DEUX lookups sont nécessaires ---

      // Étape 2: Jointure avec 'applications' pour créer et compter jobApplications
      pipeline.push({
        $lookup: {
          from: "applications",
          localField: "_id",
          foreignField: "job",
          as: "jobApplications",
        },
      });

      // Étape 3: Jointure avec 'users' pour "peupler" le client
      pipeline.push({
        $lookup: {
          from: "users",
          localField: "client._id",
          foreignField: "_id",
          as: "clientDetails",
        },
      });

      // Étape 4: Ajouter les nouveaux champs et écraser les anciens en une seule étape
      pipeline.push({
        $addFields: {
          // Le champ 'applicationCount' est maintenant calculable
          applicationCount: { $size: "$jobApplications" },
          // On remplace 'client._id' par l'objet client complet
          "client._id": { $arrayElemAt: ["$clientDetails", 0] },
        },
      });

      // Étape 5: Nettoyage des champs temporaires et sensibles
      pipeline.push({
        $project: {
          jobApplications: 0,
          clientDetails: 0,
          "client._id.password": 0,
          "client._id.emailVerificationToken": 0,
          "client._id.passwordResetToken": 0,
          "client._id.passwordResetExpires": 0,
        },
      });

      // Étape 6: Tri et Pagination
      pipeline.push({ $sort: { createdAt: -1 } });

      const countPipeline = [...pipeline, { $count: "totalResults" }];

      pipeline.push({ $skip: skip });
      pipeline.push({ $limit: limitNumber });

      const [results, totalCountResult] = await Promise.all([
        Job.aggregate(pipeline),
        Job.aggregate(countPipeline),
      ]);

      const totalResults = totalCountResult[0]?.totalResults || 0;

      res.json({ jobs: results, totalResults });
    } catch (error) {
      logger.error("Erreur chargement jobs:", {
        message: error.message,
        stack: error.stack,
      });
      res
        .status(500)
        .json({ success: false, error: "Erreur chargement des missions" });
    }
  });
  // POST /api/jobs - Création d'une mission
  router.post(
    "/",
    authenticateToken,
    requireRole("client", "admin"),
    async (req, res) => {
      try {
        // 1. On déstructure EXPLICITEMENT les champs attendus du formulaire
        const {
          title,
          description,
          clonedFrom,
          category,
          type,
          budget,
          location,
          requirements,
          deadline,
          startDate,
          duration,
          featured,
          tags,
          isUrgent,
        } = req.body;

        // 2. Validation serveur de base
        if (!title || !description || !budget || !budget.min || !budget.max) {
          return res
            .status(400)
            .json({ success: false, error: "Champs obligatoires manquants." });
        }

        // 3. On crée la nouvelle offre avec les données validées et contrôlées
        const job = new Job({
          title,
          description,
          clonedFrom: clonedFrom || null,
          category,
          type,
          budget: {
            min: budget.min,
            max: budget.max,
            currency: budget.currency,
          },
          location,
          requirements,
          client: {
            _id: req.user._id,
            name: req.user.profile?.fullName || req.user.email,
            company: req.user.profile?.company,
            avatar: req.user.profile?.avatar,
          },
          status: "published", // Le statut est défini par le backend, pas par le client
          deadline: deadline || null,
          startDate: startDate || null,
          duration,
          featured,
          tags,
          isUrgent,
        });

        await job.save();
        logger.info("Mission créée", {
          jobId: job._id,
          clientId: req.user._id,
        });

        // Émettre un événement pour notifier les utilisateurs
        io.emit("new-job-posted", job);

        res.status(201).json({ success: true, job });
      } catch (error) {
        // Gestion d'erreur améliorée
        if (error.name === "ValidationError") {
          const messages = Object.values(error.errors)
            .map((err) => err.message)
            .join(". ");
          return res.status(400).json({ success: false, error: messages });
        }
        logger.error("Erreur création mission:", error);
        res.status(500).json({
          success: false,
          error: "Erreur lors de la création de la mission",
        });
      }
    }
  );

  // ### NOUVELLE ROUTE : GET /api/jobs/my-jobs ###

  router.get("/my-jobs", authenticateToken, async (req, res) => {
    try {
      if (req.user.role !== "client") {
        return res.status(403).json({ success: false, error: "Accès refusé" });
      }

      const clientId = req.user._id;
      const { page = 1, limit = 10, search = "", status = "" } = req.query;
      const pageNumber = parseInt(page, 10);
      const limitNumber = parseInt(limit, 10);
      const skip = (pageNumber - 1) * limitNumber;

      const allClientJobIds = await Job.find({
        "client._id": clientId,
      }).distinct("_id");

      if (allClientJobIds.length === 0) {
        return res.json({
          applications: [],
          totalCount: 0,
          totalPages: 0,
          stats: { totalJobs: 0, pendingCount: 0, acceptedCount: 0 },
        });
      }

      // --- LOGIQUE DE FILTRAGE AMÉLIORÉE ---
      let relevantJobIds = allClientJobIds;
      const applicationFilter = {};

      if (status && status !== "all") {
        if (status === "accepted") {
          // "En mission"
          relevantJobIds = await Job.find({
            _id: { $in: allClientJobIds },
            status: { $ne: "filled" },
          }).distinct("_id");
          applicationFilter.status = "accepted";
        } else if (status === "filled") {
          // "Terminée"
          relevantJobIds = await Job.find({
            _id: { $in: allClientJobIds },
            status: "filled",
          }).distinct("_id");
          applicationFilter.status = "accepted";
        } else {
          // "pending", "rejected"
          applicationFilter.status = status;
        }
      }
      applicationFilter.job = { $in: relevantJobIds };

      // --- Le reste de la logique reste identique ---
      const [pendingCount, acceptedCount] = await Promise.all([
        Application.countDocuments({
          job: { $in: allClientJobIds },
          status: "pending",
        }),
        Application.countDocuments({
          job: { $in: allClientJobIds },
          status: "accepted",
        }),
      ]);
      const stats = {
        totalJobs: allClientJobIds.length,
        pendingCount,
        acceptedCount,
      };

      if (search) {
        const userSearchFilter = {
          role: "candidate",
          $or: [
            { "profile.firstName": { $regex: search, $options: "i" } },
            { "profile.lastName": { $regex: search, $options: "i" } },
            { "profile.profession": { $regex: search, $options: "i" } },
          ],
        };
        const userIds = await User.find(userSearchFilter).distinct("_id");
        if (userIds.length === 0) {
          return res.json({
            applications: [],
            totalCount: 0,
            totalPages: 0,
            stats,
          });
        }
        applicationFilter.candidate = { $in: userIds };
      }

      const totalCount = await Application.countDocuments(applicationFilter);
      const totalPages = Math.ceil(totalCount / limitNumber);

      const applications = await Application.find(applicationFilter)
        .populate({ path: "candidate", select: "profile" })
        .populate({ path: "job", select: "title category status" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean();

      res.json({ applications, totalCount, totalPages, stats });
    } catch (error) {
      logger.error("Erreur récupération des missions du client:", error);
      res
        .status(500)
        .json({
          success: false,
          error: "Erreur lors de la récupération de vos missions",
        });
    }
  });

  // router.get("/my-jobs", authenticateToken, async (req, res) => {
  //   try {
  //     if (req.user.role !== "client") {
  //       return res.status(403).json({ success: false, error: "Accès refusé" });
  //     }
  //     const clientId = req.user._id;

  //     // 1. Trouver tous les jobs du client. .lean() est plus rapide car il ne renvoie que des objets JS bruts.
  //     const clientJobs = await Job.find({ "client._id": clientId })
  //       .sort({ createdAt: -1 })
  //       .lean();

  //     // Si le client n'a pas de jobs, on renvoie un tableau vide.
  //     if (clientJobs.length === 0) {
  //       return res.json([]);
  //     }

  //     // 2. Récupérer les IDs de tous ses jobs.
  //     const jobIds = clientJobs.map((job) => job._id);

  //     // 3. Trouver TOUTES les applications liées à ces jobs en UNE SEULE requête.
  //     const applicationsForJobs = await Application.find({
  //       job: { $in: jobIds },
  //     })
  //       .populate({
  //         path: "candidate",
  //         model: "User",
  //         select: "profile",
  //       })
  //       .lean();

  //     // 4. Grouper les candidatures par job ID pour un accès facile.
  //     const applicationsMap = {};
  //     for (const app of applicationsForJobs) {
  //       const jobId = app.job.toString();
  //       if (!applicationsMap[jobId]) {
  //         applicationsMap[jobId] = [];
  //       }
  //       applicationsMap[jobId].push(app);
  //     }

  //     // 5. Attacher le tableau de candidatures correspondant à chaque job.
  //     const jobsWithApplications = clientJobs.map((job) => {
  //       const jobId = job._id.toString();
  //       return {
  //         ...job,
  //         applications: applicationsMap[jobId] || [], // Attache les candidatures ou un tableau vide
  //       };
  //     });

  //     res.json(jobsWithApplications);
  //   } catch (error) {
  //     logger.error("Erreur récupération des missions du client:", error);
  //     res.status(500).json({
  //       success: false,
  //       error: "Erreur lors de la récupération de vos missions",
  //     });
  //   }
  // });

  // GET /api/jobs/:jobId - Détail d'une mission
  router.get("/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;

      // 1. On récupère le job. On n'essaie PLUS de peupler 'applications' ici.
      const job = await Job.findById(jobId).lean();

      if (!job) {
        return res
          .status(404)
          .json({ success: false, error: "Mission introuvable" });
      }

      // 2. On récupère les applications séparément.
      const applications = await Application.find({ job: jobId })
        .populate(
          "candidate",
          "profile.firstName profile.lastName profile.avatar"
        )
        .lean();

      // 3. On combine les résultats
      res.json({ ...job, applications });
    } catch (error) {
      logger.error("Erreur chargement détail job:", error);
      res.status(500).json({
        success: false,
        error: "Erreur chargement du détail de la mission",
      });
    }
  });

  // POST /api/jobs/:jobId/apply - Candidature à une mission
  router.post(
    "/:jobId/apply",
    authenticateToken,
    upload.array("attachments", 5),
    async (req, res) => {
      try {
        const { jobId } = req.params;
        const { coverLetter } = req.body;
        const candidateId = req.user._id;

        // 1. Vérifier que le job existe
        const job = await Job.findById(jobId);
        if (!job) {
          return res
            .status(404)
            .json({ success: false, error: "Mission introuvable" });
        }

        // 2. Vérifier si le candidat a déjà postulé (maintenant on cherche dans la collection Application)
        const existingApplication = await Application.findOne({
          job: jobId,
          candidate: candidateId,
        });

        if (existingApplication) {
          return res
            .status(400)
            .json({ success: false, error: "Déjà candidat à cette mission" });
        }

        // 3. Traiter les pièces jointes
        const attachments = (req.files || []).map((file) => ({
          filename: file.filename,
          originalName: file.originalname,
          path: file.path,
          mimetype: file.mimetype,
          size: file.size,
        }));

        // 4. Créer une NOUVELLE instance du modèle Application
        const newApplication = new Application({
          job: jobId,
          candidate: candidateId,
          client: job.client._id,
          coverLetter: coverLetter,
          attachments: attachments,
          status: "pending", // Le statut par défaut est déjà "pending" dans le schéma
        });

        // 5. Sauvegarder la nouvelle candidature
        await newApplication.save();

        // 6. (Optionnel mais recommandé) Mettre à jour le compteur dans le job
        await job.incrementApplications();

        logger.info(
          "Nouvelle candidature enregistrée dans la collection 'applications'",
          { jobId, candidateId }
        );
        res.json({ success: true, message: "Candidature envoyée" });
      } catch (error) {
        logger.error("Erreur candidature:", error);
        res
          .status(500)
          .json({ success: false, error: "Erreur lors de la candidature" });
      }
    }
  );
  // router.post(
  //   "/:jobId/apply",
  //   authenticateToken,
  //   upload.array("attachments", 5),
  //   async (req, res) => {
  //     try {
  //       const { jobId } = req.params;
  //       const { coverLetter, availability, proposedRate } = req.body;
  //       const candidateId = req.user._id;

  //       const job = await Job.findById(jobId);
  //       if (!job) {
  //         return res
  //           .status(404)
  //           .json({ success: false, error: "Mission introuvable" });
  //       }

  //       if (
  //         job.applications.some(
  //           (app) => String(app.candidate) === String(candidateId)
  //         )
  //       ) {
  //         return res
  //           .status(400)
  //           .json({ success: false, error: "Déjà candidat à cette mission" });
  //       }

  //       // Traiter les fichiers uploadés (req.files est un tableau de fichiers)
  //       const attachments = req.files.map((file) => ({
  //         filename: file.filename,
  //         originalName: file.originalname,
  //         path: file.path,
  //         mimetype: file.mimetype,
  //         size: file.size,
  //       }));

  //       job.applications.push({
  //         candidate: candidateId,
  //         // JSON.parse est nécessaire car les objets ont été envoyés en format texte
  //         coverLetter: coverLetter,
  //         availability: JSON.parse(availability),
  //         proposedRate: JSON.parse(proposedRate),
  //         attachments: attachments, // On ajoute les infos des fichiers
  //         status: "pending",
  //         appliedAt: new Date(),
  //       });

  //       await job.save();

  //       logger.info("Nouvelle candidature", { jobId, candidateId });
  //       res.json({ success: true, message: "Candidature envoyée" });
  //     } catch (error) {
  //       logger.error("Erreur candidature:", error);
  //       res
  //         .status(500)
  //         .json({ success: false, error: "Erreur lors de la candidature" });
  //     }
  //   }
  // );

  // POST /api/jobs/:jobId/recommend - Recommander un employé et attribuer un badge
  router.post("/:jobId/recommend", authenticateToken, async (req, res) => {
    try {
      const { jobId } = req.params;
      const { employeeId, message } = req.body;
      const employerId = req.user._id;

      // 1. Vérifier que le job existe
      const job = await Job.findById(jobId).lean();
      if (!job) {
        return res
          .status(404)
          .json({ success: false, error: "Mission introuvable" });
      }

      // 2. Vérifier que l'utilisateur est bien le client du job
      if (String(job.client._id) !== String(employerId)) {
        return res
          .status(403)
          .json({ success: false, error: "Accès interdit" });
      }

      // 3. Vérifier que l'employé a bien postulé et a été accepté
      const application = await Application.findOne({
        job: jobId,
        candidate: employeeId,
        status: "accepted",
      }).populate("candidate", "profile email role");

      if (!application) {
        return res.status(400).json({
          success: false,
          error: "Cet employé n'a pas été accepté pour cette mission",
        });
      }

      // 4. Ajouter la recommandation dans le job
      await Job.findByIdAndUpdate(jobId, {
        $push: {
          recommendations: {
            employee: employeeId,
            employer: employerId,
            message,
            createdAt: new Date(),
          },
        },
      });

      // 5. Mettre à jour le badge du candidat
      const totalRecs = await Job.countDocuments({
        "recommendations.employee": employeeId,
      });

      let newBadge = "Bronze";
      if (totalRecs >= 15) newBadge = "Or";
      else if (totalRecs >= 5) newBadge = "Argent";

      const user = await User.findById(employeeId);
      if (user) {
        user.profile.recommendationBadge = newBadge;
        await user.save();

        // Notification temps réel
        io.to(employeeId).emit("recommendation-received", {
          newBadge,
          employerName: job.client.name,
        });
      }

      logger.info("Nouvelle recommandation", { jobId, employeeId, newBadge });
      res.json({
        success: true,
        message: "Recommandation enregistrée",
        badge: newBadge,
      });
    } catch (error) {
      logger.error("Erreur recommandation:", error);
      res
        .status(500)
        .json({ success: false, error: "Erreur lors de la recommandation" });
    }
  });

  router.patch(
    "/:id/status",
    authenticateToken,
    requireRole("client", "admin"),
    async (req, res) => {
      try {
        const { id } = req.params;
        let { status } = req.body;
        const clientId = req.user._id;

        // Normalisation : accepter 'completed' côté client mais mapper sur un statut valide
        const aliasMap = {
          completed: "filled", // <-- choisis 'filled' ou 'closed' selon sémantique
          done: "filled",
          finished: "filled",
        };

        if (aliasMap[status]) {
          status = aliasMap[status];
        }

        // Validation du statut reçu (valeurs côté API)
        const allowedStatus = [
          "published",
          "pending",
          "filled",
          "archived",
          "paused",
          "closed",
          "interview",
        ];
        if (!status || !allowedStatus.includes(status)) {
          return res
            .status(400)
            .json({ success: false, error: "Statut invalide." });
        }

        // suite inchangée...
        const job = await Job.findById(id);
        if (!job) {
          return res
            .status(404)
            .json({ success: false, error: "Mission non trouvée." });
        }

        if (
          job.client._id.toString() !== clientId.toString() &&
          req.user.role !== "admin"
        ) {
          return res
            .status(403)
            .json({ success: false, error: "Accès non autorisé." });
        }

        job.status = status;
        const updatedJob = await job.save();

        logger.info("Statut de la mission mis à jour", {
          jobId: id,
          newStatus: status,
        });

        res.json({ success: true, job: updatedJob });
      } catch (error) {
        logger.error("Erreur mise à jour statut mission:", error);
        res.status(500).json({ success: false, error: "Erreur serveur." });
      }
    }
  );

  // Récupère l'historique paginé des missions TERMINÉES d'un client.
  router.get(
    "/my-jobs/history",
    authenticateToken,
    requireRole("client"),
    async (req, res) => {
      try {
        const clientId = req.user._id;
        const { page = 1, limit = 10 } = req.query;
        const pageNumber = parseInt(page, 10);
        const limitNumber = parseInt(limit, 10);
        const skip = (pageNumber - 1) * limitNumber;

        // --- MODIFICATION CLÉ ---
        // Le filtre inclut maintenant l'ID du client ET le statut "terminé".
        const filter = {
          "client._id": clientId,
          status: "filled", // On ne récupère que les missions terminées
        };

        // On exécute les deux requêtes en parallèle pour la performance
        const [jobs, totalJobs] = await Promise.all([
          Job.find(filter)
            .sort({ updatedAt: -1 }) // Trié par date de fin de mission (plus pertinent ici)
            .skip(skip)
            .limit(limitNumber)
            .select("title status createdAt updatedAt applicationCount budget") // Ajout de updatedAt
            .lean(),
          Job.countDocuments(filter),
        ]);

        const totalPages = Math.ceil(totalJobs / limitNumber);

        res.json({
          jobs,
          pagination: {
            currentPage: pageNumber,
            totalPages,
            totalJobs,
          },
        });
      } catch (error) {
        logger.error("Erreur récupération historique des missions:", error);
        res.status(500).json({
          success: false,
          error: "Erreur lors de la récupération de votre historique",
        });
      }
    }
  );

  // router.post(
  //   "/:id/republish",
  //   authenticateToken,
  //   requireRole("client"),
  //   async (req, res) => {
  //     try {
  //       const originalJobId = req.params.id;
  //       const clientId = req.user._id;

  //       // 1. Trouver la mission originale
  //       // On utilise .lean() pour obtenir un objet JS simple, plus facile à manipuler.
  //       const originalJob = await Job.findById(originalJobId).lean();

  //       // 2. Vérifications de sécurité et d'existence
  //       if (!originalJob) {
  //         return res
  //           .status(404)
  //           .json({ success: false, error: "Mission originale non trouvée." });
  //       }
  //       if (originalJob.client._id.toString() !== clientId.toString()) {
  //         return res
  //           .status(403)
  //           .json({ success: false, error: "Accès non autorisé." });
  //       }

  //       // 3. Préparer les données de la nouvelle mission
  //       const newJobData = { ...originalJob };

  //       // 4. Supprimer ou réinitialiser les champs spécifiques à l'ancienne mission
  //       delete newJobData._id; // Mongoose créera un nouvel _id
  //       delete newJobData.createdAt; // Mongoose ajoutera les nouveaux timestamps
  //       delete newJobData.updatedAt;

  //       // 5. Réinitialiser les champs dynamiques et le statut
  //       newJobData.status = "published"; // La nouvelle mission est active
  //       newJobData.applicationCount = 0;
  //       newJobData.viewCount = 0;
  //       newJobData.recommendations = []; // Vider les recommandations de l'ancienne mission

  //       // 6. Créer et sauvegarder la nouvelle mission
  //       const newJob = new Job(newJobData);
  //       await newJob.save();

  //       logger.info("Mission republiée avec succès", {
  //         originalJobId,
  //         newJobId: newJob._id,
  //         clientId,
  //       });

  //       // 201 Created est le code de statut approprié ici
  //       res.status(201).json({ success: true, job: newJob });
  //     } catch (error) {
  //       logger.error("Erreur lors de la republication de la mission:", error);
  //       res.status(500).json({ success: false, error: "Erreur serveur." });
  //     }
  //   }
  // );

  return router;
};
