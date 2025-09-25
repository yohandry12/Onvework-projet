const express = require("express");
const path = require("path");
const fs = require("fs");
const { authenticateToken } = require("../middleware/auth");
const { logger } = require("../utils/logger");

const router = express.Router();

// Configuration des chemins
const UPLOADS_BASE_PATH = path.join(process.cwd(), "uploads");

// Fonction utilitaire pour vérifier la sécurité des chemins
const isPathSafe = (requestedPath, baseDir) => {
  const resolvedPath = path.resolve(requestedPath);
  const resolvedBaseDir = path.resolve(baseDir);
  return resolvedPath.startsWith(resolvedBaseDir);
};

// Fonction utilitaire pour lister les fichiers d'un dossier
const listDirectoryFiles = (dirPath) => {
  try {
    if (!fs.existsSync(dirPath)) {
      return [];
    }
    return fs.readdirSync(dirPath).filter((file) => {
      const filePath = path.join(dirPath, file);
      return fs.statSync(filePath).isFile();
    });
  } catch (error) {
    logger.error("Erreur lors de la lecture du dossier:", error);
    return [];
  }
};

// ROUTE PRINCIPALE : GET /api/files/:folder/:filename
router.get("/:folder/:filename", authenticateToken, async (req, res) => {
  try {
    const { folder, filename } = req.params;

    // Validation des dossiers autorisés
    const allowedFolders = ["diplomas", "attachments", "avatars"];
    if (!allowedFolders.includes(folder)) {
      logger.warn("Tentative d'accès à un dossier non autorisé:", {
        folder,
        userId: req.user?._id,
      });
      return res.status(403).json({
        success: false,
        error: "Accès non autorisé à ce type de fichier",
        allowedFolders,
      });
    }

    // Validation du nom de fichier (sécurité path traversal)
    if (
      filename.includes("..") ||
      filename.includes("/") ||
      filename.includes("\\")
    ) {
      logger.warn("Tentative d'attaque path traversal:", {
        filename,
        userId: req.user?._id,
      });
      return res.status(400).json({
        success: false,
        error: "Nom de fichier invalide",
      });
    }

    // Construction du chemin complet
    const folderPath = path.join(UPLOADS_BASE_PATH, folder);
    const filePath = path.join(folderPath, filename);

    // Vérification de sécurité supplémentaire
    if (!isPathSafe(filePath, UPLOADS_BASE_PATH)) {
      logger.warn("Tentative d'accès en dehors du dossier uploads:", {
        filePath,
        userId: req.user?._id,
      });
      return res.status(403).json({
        success: false,
        error: "Accès non autorisé",
      });
    }

    // Vérification de l'existence du fichier
    if (!fs.existsSync(filePath)) {
      const availableFiles = listDirectoryFiles(folderPath);

      logger.warn("Fichier non trouvé:", {
        requestedFile: filename,
        folder,
        filePath,
        userId: req.user?._id,
        availableFiles,
      });

      return res.status(404).json({
        success: false,
        error: "Fichier non trouvé",
        debug: {
          requestedFile: filename,
          folder: folder,
          availableFiles: availableFiles,
          searchPath: filePath,
        },
      });
    }

    // Définir le type de contenu basé sur l'extension
    const ext = path.extname(filename).toLowerCase();
    const contentTypes = {
      ".pdf": "application/pdf",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
      ".doc": "application/msword",
      ".docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };

    if (contentTypes[ext]) {
      res.setHeader("Content-Type", contentTypes[ext]);
    }

    // Envoi du fichier
    res.download(filePath, filename, (err) => {
      if (err) {
        logger.error("Erreur lors de l'envoi du fichier:", {
          error: err.message,
          filePath,
          userId: req.user?._id,
        });

        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            error: "Erreur lors du téléchargement du fichier",
          });
        }
      } else {
        logger.info("Fichier téléchargé avec succès:", {
          filename,
          folder,
          userId: req.user?._id,
        });
      }
    });
  } catch (error) {
    logger.error("Erreur route téléchargement:", error);
    res.status(500).json({
      success: false,
      error: "Erreur serveur",
      message: error.message,
    });
  }
});

// ROUTE DE DEBUG : GET /api/files/:folder (liste les fichiers)
router.get("/:folder", authenticateToken, async (req, res) => {
  try {
    const { folder } = req.params;
    const allowedFolders = ["diplomas", "attachments", "avatars"];

    if (!allowedFolders.includes(folder)) {
      return res.status(403).json({
        success: false,
        error: "Dossier non autorisé",
        allowedFolders,
      });
    }

    const folderPath = path.join(UPLOADS_BASE_PATH, folder);
    const files = listDirectoryFiles(folderPath);

    // Informations détaillées sur chaque fichier
    const filesInfo = files.map((file) => {
      const filePath = path.join(folderPath, file);
      const stats = fs.statSync(filePath);

      return {
        name: file,
        size: stats.size,
        created: stats.birthtime,
        modified: stats.mtime,
        extension: path.extname(file),
        downloadUrl: `/api/files/${folder}/${file}`,
      };
    });

    res.json({
      success: true,
      folder: folder,
      path: folderPath,
      files: filesInfo,
      count: files.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("Erreur liste fichiers:", error);
    res.status(500).json({
      success: false,
      error: "Erreur serveur",
      message: error.message,
    });
  }
});

// ROUTE ALTERNATIVE avec query param (compatibilité avec votre code existant)
router.get("/download", authenticateToken, async (req, res) => {
  try {
    const { filepath } = req.query;

    if (!filepath) {
      return res.status(400).json({
        success: false,
        error: "Paramètre filepath manquant",
        example: "/api/files/download?filepath=uploads/diplomas/fichier.png",
      });
    }

    // Construction du chemin complet
    let fullPath;
    if (filepath.startsWith("uploads/")) {
      // Chemin relatif depuis la racine (ex: uploads/diplomas/fichier.png)
      fullPath = path.join(process.cwd(), filepath);
    } else {
      // Nom de fichier seul - essayer de le trouver dans tous les dossiers
      const allowedFolders = ["diplomas", "attachments", "avatars"];
      let foundPath = null;

      for (const folder of allowedFolders) {
        const testPath = path.join(UPLOADS_BASE_PATH, folder, filepath);
        if (fs.existsSync(testPath)) {
          foundPath = testPath;
          break;
        }
      }

      if (!foundPath) {
        // Lister tous les fichiers disponibles pour debug
        const allFiles = {};
        allowedFolders.forEach((folder) => {
          allFiles[folder] = listDirectoryFiles(
            path.join(UPLOADS_BASE_PATH, folder)
          );
        });

        return res.status(404).json({
          success: false,
          error: "Fichier non trouvé dans aucun dossier",
          requestedFile: filepath,
          availableFiles: allFiles,
          hint: "Utilisez plutôt la route /api/files/:folder/:filename",
        });
      }

      fullPath = foundPath;
    }

    // Vérification de sécurité
    if (!isPathSafe(fullPath, UPLOADS_BASE_PATH)) {
      logger.warn("Tentative d'accès non autorisé via query param:", {
        filepath,
        fullPath,
        userId: req.user?._id,
      });
      return res.status(403).json({
        success: false,
        error: "Accès non autorisé",
      });
    }

    if (fs.existsSync(fullPath)) {
      res.download(fullPath, path.basename(fullPath), (err) => {
        if (err) {
          logger.error("Erreur download query param:", err);
          if (!res.headersSent) {
            res.status(500).json({
              success: false,
              error: "Erreur téléchargement",
            });
          }
        }
      });
    } else {
      res.status(404).json({
        success: false,
        error: "Fichier non trouvé",
        path: fullPath,
      });
    }
  } catch (error) {
    logger.error("Erreur route download query:", error);
    res.status(500).json({
      success: false,
      error: "Erreur serveur",
    });
  }
});

// ROUTE DE SANITÉ : GET /api/files/health
router.get("/health", (req, res) => {
  const uploadsExists = fs.existsSync(UPLOADS_BASE_PATH);
  const folders = ["diplomas", "attachments", "avatars"];
  const foldersStatus = {};

  folders.forEach((folder) => {
    const folderPath = path.join(UPLOADS_BASE_PATH, folder);
    foldersStatus[folder] = {
      exists: fs.existsSync(folderPath),
      path: folderPath,
      fileCount: fs.existsSync(folderPath)
        ? listDirectoryFiles(folderPath).length
        : 0,
    };
  });

  res.json({
    success: true,
    uploadsDirectory: {
      path: UPLOADS_BASE_PATH,
      exists: uploadsExists,
    },
    folders: foldersStatus,
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
