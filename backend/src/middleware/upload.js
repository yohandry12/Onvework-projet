// middleware/upload.js

const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;

// Configuration de Cloudinary avec vos variables d'environnement
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Création d'une instance de stockage pour Cloudinary
// Diplomas storage
const diplomaStorage = new CloudinaryStorage({
  cloudinary, // 👈 il manquait cette clé explicite
  params: {
    folder: "diplomas",
    allowed_formats: ["jpg", "png", "pdf", "doc", "docx"],
    public_id: (req, file) =>
      `diploma-${Date.now()}-${file.originalname.split(".")[0]}`,
  },
});

// Attachments storage
const attachmentStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "attachments",
    allowed_formats: ["jpg", "png", "pdf", "doc", "docx"],
    public_id: (req, file) =>
      `attachment-${Date.now()}-${file.originalname.split(".")[0]}`,
  },
});

// Avatars storage
const avatarStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "avatars",
    allowed_formats: ["jpg", "png"],
    public_id: (req, file) =>
      `avatar-${Date.now()}-${file.originalname.split(".")[0]}`,
  },
});

// Exportez le middleware multer avec la nouvelle configuration de stockage
exports.uploadDiplomas = multer({ storage: diplomaStorage });
exports.uploadAttachments = multer({ storage: attachmentStorage });
exports.uploadAvatars = multer({ storage: avatarStorage });
