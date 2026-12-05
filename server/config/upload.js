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

    const uniqueName =
      `freshman-${Date.now()}-${crypto
        .randomBytes(12)
        .toString("hex")}${extension}`;

    cb(null, uniqueName);
  },
});

function fileFilter(_req, file, cb) {
  const extension = path
    .extname(file.originalname || "")
    .toLowerCase();

  const validMimeType =
    allowedMimeTypes.has(file.mimetype);

  const validExtension =
    allowedExtensions.has(extension);

  if (
    !validMimeType ||
    !validExtension
  ) {
    return cb(
      new Error(
        "Only PDF, JPG, JPEG and PNG files are allowed."
      )
    );
  }

  cb(null, true);
}

const freshmanUpload = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 7,
  },
});

module.exports = {
  freshmanUpload,
  uploadDirectory,
  allowedMimeTypes,
  allowedExtensions,
};
