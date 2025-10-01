const multer = require("multer");
const path = require("path");
const fs = require("fs"); // On importe le module File System de Node.js

// Le chemin vers le dossier d'upload
const uploadDir = "uploads/";

// Vérifier si le dossier existe, sinon le créer
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configuration de Multer
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // On passe le chemin du dossier que nous avons vérifié/créé
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(
      null,
      file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname)
    );
  },
});

// Configuration des filtres de fichiers (OPTIONNEL MAIS RECOMMANDÉ)
// Pour n'accepter que certains types de fichiers (PDF, DOCX, images)
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
  const mimetype = allowedTypes.test(file.mimetype);
  const extname = allowedTypes.test(
    path.extname(file.originalname).toLowerCase()
  );

  if (mimetype && extname) {
    return cb(null, true);
  }
  cb(new Error("Erreur: Le type de fichier n'est pas supporté."));
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 1024 * 1024 * 5 }, // Limite la taille des fichiers à 5MB
  fileFilter: fileFilter,
});

module.exports = upload;
