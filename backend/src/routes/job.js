const express = require("express");
const { Job, User, Application } = require("../models");
const { authenticateToken } = require("../middleware/auth");
const { logger } = require("../utils/logger");
const multer = require("multer");
const { uploadAttachments } = require("../middleware/upload");
module.exports = function (io) {
  const router = express.Router();

  // POST /api/jobs - Création d'une mission

  // GET /api/jobs - Remplacée par une version gérant la recherche, le filtrage et la pagination.
  router.get("/", async (req, res) => {
    try {
      // 1. Récupérer tous les filtres possibles depuis l'URL
      const {
        search,
        category,
        experienceLevel, // Nouveau
        projectType, // Nouveau
        minBudget, // Nouveau
        maxBudget, // Nouveau
        page = 1,
        limit = 10,
      } = req.query;

      // 2. Construire l'objet de filtre dynamique
      const filter = { status: "published" };

      if (search) {
        filter.$or = [
          { title: { $regex: search, $options: "i" } },
          { description: { $regex: search, $options: "i" } },
          { "requirements.skills": { $regex: search, $options: "i" } },
        ];
      }
      if (category) {
        // Si plusieurs catégories sont envoyées (ex: "cat1,cat2"), on les gère
        filter.category = { $in: category.split(",") };
      }
      if (experienceLevel) {
        filter["requirements.experience"] = { $in: experienceLevel.split(",") };
      }
      if (projectType) {
        filter.type = projectType; // 'Hourly' ou 'Fixed Price'
      }

      // Gérer le budget
      if (minBudget || maxBudget) {
        filter["budget.max"] = {};
        if (minBudget) filter["budget.max"].$gte = parseInt(minBudget, 10);
        if (maxBudget) filter["budget.max"].$lte = parseInt(maxBudget, 10);
      }

      // 3. Gérer la pagination
      const pageNumber = parseInt(page, 10);
      const limitNumber = parseInt(limit, 10);
      const skip = (pageNumber - 1) * limitNumber;

      // 4. Exécuter la requête
      const jobs = await Job.find(filter)
        .populate({
          path: "client._id",
          model: "User",
          select: "profile.company profile.fullName",
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber);

      // Compter le nombre total de résultats pour l'affichage
      const totalResults = await Job.countDocuments(filter);

      // On renvoie les jobs ET le nombre total de résultats
      res.json({ jobs, totalResults });
    } catch (error) {
      logger.error("Erreur chargement jobs:", error);
      res
        .status(500)
        .json({ success: false, error: "Erreur chargement des missions" });
    }
  });

  router.post("/", authenticateToken, async (req, res) => {
    try {
      if (req.user.role !== "client") {
        return res
          .status(403)
          .json({ success: false, error: "Accès interdit" });
      }
      const jobData = req.body;
      const job = new Job({
        ...jobData,
        // On crée l'objet client complet comme défini dans le schéma
        client: {
          _id: req.user._id,
          name: req.user.profile?.fullName || req.user.email,
          company: req.user.profile?.company,
          avatar: req.user.profile?.avatar,
        },
        status: "published",
      });
      await job.save();
      logger.info("Mission créée", { jobId: job._id, clientId: req.user._id });
      res.status(201).json({ success: true, job });
    } catch (error) {
      logger.error("Erreur création mission:", error);
      res.status(500).json({
        success: false,
        error: "Erreur lors de la création de la mission",
      });
    }
  });

  // ### NOUVELLE ROUTE : GET /api/jobs/my-jobs ###
  // Récupère uniquement les offres publiées par le client actuellement authentifié.
  router.get("/my-jobs", authenticateToken, async (req, res) => {
    try {
      if (req.user.role !== "client") {
        return res.status(403).json({ success: false, error: "Accès refusé" });
      }
      const clientId = req.user._id;

      // 1. Trouver tous les jobs du client. .lean() est plus rapide car il ne renvoie que des objets JS bruts.
      const clientJobs = await Job.find({ "client._id": clientId })
        .sort({ createdAt: -1 })
        .lean();

      // Si le client n'a pas de jobs, on renvoie un tableau vide.
      if (clientJobs.length === 0) {
        return res.json([]);
      }

      // 2. Récupérer les IDs de tous ses jobs.
      const jobIds = clientJobs.map((job) => job._id);

      // 3. Trouver TOUTES les applications liées à ces jobs en UNE SEULE requête.
      const applicationsForJobs = await Application.find({
        job: { $in: jobIds },
      })
        .populate({
          path: "candidate",
          model: "User",
          select: "profile",
        })
        .lean();

      // 4. Grouper les candidatures par job ID pour un accès facile.
      const applicationsMap = {};
      for (const app of applicationsForJobs) {
        const jobId = app.job.toString();
        if (!applicationsMap[jobId]) {
          applicationsMap[jobId] = [];
        }
        applicationsMap[jobId].push(app);
      }

      // 5. Attacher le tableau de candidatures correspondant à chaque job.
      const jobsWithApplications = clientJobs.map((job) => {
        const jobId = job._id.toString();
        return {
          ...job,
          applications: applicationsMap[jobId] || [], // Attache les candidatures ou un tableau vide
        };
      });

      res.json(jobsWithApplications);
    } catch (error) {
      logger.error("Erreur récupération des missions du client:", error);
      res.status(500).json({
        success: false,
        error: "Erreur lors de la récupération de vos missions",
      });
    }
  });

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
    uploadAttachments.array("attachments", 5),
    async (req, res) => {
      try {
        const { jobId } = req.params;
        const { coverLetter, availability, proposedRate } = req.body;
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
        const attachments = req.files.map((file) => ({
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
          coverLetter: coverLetter,
          availability: JSON.parse(availability),
          proposedRate: JSON.parse(proposedRate),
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

      const job = await Job.findById(jobId).populate(
        "applications.candidate",
        "profile email role"
      );

      if (!job) {
        return res
          .status(404)
          .json({ success: false, error: "Mission introuvable" });
      }

      // Vérifier que l'utilisateur est bien l'employeur
      if (String(job.client._id) !== String(employerId)) {
        return res
          .status(403)
          .json({ success: false, error: "Accès interdit" });
      }

      // Vérifier que l'employé a postulé et a été accepté
      const application = job.applications.find((app) => {
        const candidateId = app.candidate._id
          ? app.candidate._id
          : app.candidate;
        return (
          mongoose.Types.ObjectId(employeeId).equals(candidateId) &&
          app.status === "accepted"
        );
      });

      // Ajouter la recommandation
      job.recommendations.push({
        employee: employeeId,
        employer: employerId,
        message,
        createdAt: new Date(),
      });
      await job.save();

      // Mettre à jour le badge de l'employé (progression bronze → argent → or)
      const user = await User.findById(employeeId);
      if (user) {
        // Compter le nombre de recommandations
        const totalRecs = await Job.countDocuments({
          "recommendations.employee": employeeId,
        });
        let newBadge = "Bronze";
        if (totalRecs >= 15) newBadge = "Or";
        else if (totalRecs >= 5) newBadge = "Argent";
        user.profile.recommendationBadge = newBadge;
        await user.save();
        // --- DÉBUT DE LA LOGIQUE DE NOTIFICATION ---
        const notificationData = {
          newBadge: user.profile.recommendationBadge,
          employerName: job.client.name, // Nom de l'entreprise ou du client
        };

        // Émettre un événement vers la room privée du candidat
        io.to(employeeId).emit("recommendation-received", notificationData);
        // --- FIN DE LA LOGIQUE DE NOTIFICATION ---
      }

      logger.info("Nouvelle recommandation", { jobId, employeeId, badge });
      res.json({
        success: true,
        message: "Recommandation enregistrée",
        badge: badge || "Bronze",
      });
    } catch (error) {
      logger.error("Erreur recommandation:", error);
      res
        .status(500)
        .json({ success: false, error: "Erreur lors de la recommandation" });
    }
  });

  return router;
};
