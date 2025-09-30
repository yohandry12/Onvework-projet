// middleware/upload.js
const multer = require("multer");
const path = require("path");

// Configuration simple pour sauvegarder les fichiers dans un dossier 'uploads'
// Pour la production, préférez un service comme Cloudinary, S3, etc.
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    // Crée un nom de fichier unique pour éviter les conflits
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(
      null,
      file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname)
    );
  },
});

const upload = multer({ storage: storage });

module.exports = upload;
