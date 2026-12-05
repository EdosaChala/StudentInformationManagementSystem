const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDirectory = path.join(
  __dirname,
  "..",
  "uploads",
  "freshman"
);

// Make sure the upload directory exists.
if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, {
    recursive: true,
  });
}

const allowedMimeTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

const allowedExtensions = new Set([
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (_req, file, cb) => {
    const extension = path
      .extname(file.originalname || "")
      .toLowerCase();

    const uniqueName = [
      "freshman",
      Date.now(),
      crypto.randomBytes(12).toString("hex"),
      extension,
    ].join("-");

    cb(null, uniqueName);
  },
});

function fileFilter(_req, file, cb) {
  const extension = path
    .extname(file.originalname || "")
    .toLowerCase();

  const mimeTypeIsAllowed =
    allowedMimeTypes.has(file.mimetype);

  const extensionIsAllowed =
    allowedExtensions.has(extension);

  if (
    !mimeTypeIsAllowed ||
    !extensionIsAllowed
  ) {
    return cb(
      new multer.MulterError(
        "LIMIT_UNEXPECTED_FILE"
      )
    );
  }

  cb(null, true);
}

const freshmanUpload = multer({
  storage,

  fileFilter,

  limits: {
    // 5 MB per file
    fileSize: 5 * 1024 * 1024,

    // Exactly six document fields are expected
    files: 6,
  },
});

module.exports = {
  freshmanUpload,
  uploadDirectory,
  allowedMimeTypes,
  allowedExtensions,
};