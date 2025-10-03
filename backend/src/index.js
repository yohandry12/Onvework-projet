const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mongoSanitize = require("express-mongo-sanitize");
const { Server } = require("socket.io");
const { createServer } = require("http");
require("dotenv").config();
const fs = require("fs"); // Importer le module 'File System' de Node.js
const path = require("path");

const { errorHandler } = require("./middleware/errorHandler");
const { logger, requestLogger } = require("./utils/logger");

// Routes
const authRoutes = require("./routes/auth");
const jobRoutes = require("./routes/job");
const applicationsRouter = require("./routes/applications");
const dashboardRouter = require("./routes/dashboard");
const userRoutes = require("./routes/users");
const filesRouter = require("./routes/files");
const testimonialRoutes = require("./routes/testimonials");
const reportRoutes = require("./routes/reports");
// const uploadRoutes = require('./routes/upload');

// --- CORRECTION: Centraliser la liste des origines autorisées ---
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  process.env.FRONTEND_URL,
].filter(Boolean); // .filter(Boolean) pour retirer les entrées vides ou nulles

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    // --- CORRECTION: Utiliser la liste des origines ici ---
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  },
});

// Middlewares de sécurité
app.use(helmet());
app.use(
  cors({
    // Utiliser la même liste ici pour la cohérence
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(mongoSanitize()); // Protection contre injection NoSQL
app.use(requestLogger);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1100, // limite par IP
  message: {
    error: "Trop de requêtes, réessayez dans 15 minutes",
  },
});
app.use("/api/", limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 305, // 5 tentatives de connexion
  message: {
    error: "Trop de tentatives de connexion, réessayez dans 15 minutes",
  },
});

// Connexion à MongoDB
const connectDB = async () => {
  try {
    const mongoURI =
      process.env.MONGODB_URI || "mongodb://localhost:27017/overwork";
    await mongoose.connect(mongoURI);
    logger.info("Connexion à MongoDB réussie");
  } catch (error) {
    logger.error("Erreur de connexion MongoDB:", error);
    process.exit(1);
  }
};

// Routes de base
app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    message: "Onvework API fonctionne",
    timestamp: new Date().toISOString(),
  });
});

// Routes principales
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/jobs", jobRoutes(io));
app.use("/api/applications", applicationsRouter(io));
app.use("/api/dashboard", dashboardRouter(io));
app.use("/api/users", userRoutes(io));
app.use("/api/files", filesRouter);
app.use("/api/testimonials", testimonialRoutes);
app.use("/api/reports", reportRoutes);
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));
// WebSocket pour notifications temps réel
io.on("connection", (socket) => {
  logger.info("Utilisateur connecté:", socket.id);

  // Rejoindre une room spécifique à l'utilisateur
  socket.on("join-user-room", (userId) => {
    if (userId) {
      socket.join(`user-${userId}`);
      logger.info(`Utilisateur ${userId} rejoint sa room`);
    }
  });

  // Événements personnalisés
  socket.on("new-application", (data) => {
    // Notifier le client qui a posté le job
    io.to(`user-${data.clientId}`).emit("application-received", {
      jobId: data.jobId,
      jobTitle: data.jobTitle,
      candidateName: data.candidateName,
      timestamp: new Date(),
    });
  });

  socket.on("application-status-update", (data) => {
    // Notifier le candidat du changement de statut
    io.to(`user-${data.candidateId}`).emit("application-updated", {
      applicationId: data.applicationId,
      status: data.status,
      jobTitle: data.jobTitle,
      timestamp: new Date(),
    });
  });

  socket.on("disconnect", () => {
    logger.info("Utilisateur déconnecté:", socket.id);
  });
});

// Middleware de gestion d'erreurs (doit être en dernier)
app.use(errorHandler);

// Démarrage du serveur
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  await connectDB();

  server.listen(PORT, () => {
    logger.info(`🚀 Serveur Overwork démarré sur le port ${PORT}`);
    logger.info(
      `📱 Frontend URL: ${process.env.FRONTEND_URL || "http://localhost:5173"}`
    );
    logger.info(
      `🗄️  Base de données: ${
        process.env.MONGODB_URI || "mongodb://localhost:27017/overwork"
      }`
    );
  });
};

// Gestion propre de l'arrêt
process.on("SIGTERM", async () => {
  logger.info("Signal SIGTERM reçu, arrêt du serveur...");
  server.close(() => {
    mongoose.connection.close();
    process.exit(0);
  });
});

process.on("SIGINT", async () => {
  logger.info("Signal SIGINT reçu, arrêt du serveur...");
  server.close(() => {
    mongoose.connection.close();
    process.exit(0);
  });
});

startServer().catch((error) => {
  logger.error("Erreur au démarrage du serveur:", error);
  process.exit(1);
});

module.exports = { io };
