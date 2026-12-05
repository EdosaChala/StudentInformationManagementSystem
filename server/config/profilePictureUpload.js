const multer = require("multer");
const path = require("path");

const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const uploadProfilePicture = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);
    if (!allowedTypes.has(file.mimetype) || !allowedExtensions.has(extension)) {
      return callback(new Error("Choose a JPG, PNG, or WebP image."));
    }
    callback(null, true);
  },
});

module.exports = uploadProfilePicture;
