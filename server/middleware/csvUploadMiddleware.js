const multer = require("multer");
const path = require("path");

/*
|--------------------------------------------------------------------------
| CSV Upload Configuration
|--------------------------------------------------------------------------
|
| We keep the CSV in memory because:
|
| 1. We do not need to permanently store the original CSV.
| 2. The import service processes the file immediately.
| 3. It avoids unnecessary files being left on the server.
|
|--------------------------------------------------------------------------
*/

const storage = multer.memoryStorage();

/*
|--------------------------------------------------------------------------
| Allowed MIME types
|--------------------------------------------------------------------------
|
| Different browsers/operating systems may send different MIME types
| for CSV files, so we support the common valid variants.
|
|--------------------------------------------------------------------------
*/

const ALLOWED_MIME_TYPES = new Set([
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "text/plain",
]);

/*
|--------------------------------------------------------------------------
| Allowed extension
|--------------------------------------------------------------------------
*/

const ALLOWED_EXTENSIONS = new Set([
  ".csv",
]);

/*
|--------------------------------------------------------------------------
| File filter
|--------------------------------------------------------------------------
*/

function fileFilter(_req, file, callback) {
  const extension = path
    .extname(file.originalname || "")
    .toLowerCase();

  const validExtension =
    ALLOWED_EXTENSIONS.has(extension);

  const validMimeType =
    ALLOWED_MIME_TYPES.has(
      file.mimetype
    );

  /*
   * Require BOTH:
   *
   * - .csv extension
   * - accepted CSV MIME type
   */

  if (
    !validExtension ||
    !validMimeType
  ) {
    return callback(
      new Error(
        "Only CSV files are allowed."
      )
    );
  }

  callback(null, true);
}

/*
|--------------------------------------------------------------------------
| Multer instance
|--------------------------------------------------------------------------
|
| Maximum file size:
| 5 MB
|
| This is more than enough for the official freshman eligibility
| CSV in normal university use.
|
|--------------------------------------------------------------------------
*/

const uploadFreshmanEligibilityCsv =
  multer({
    storage,

    fileFilter,

    limits: {
      fileSize:
        5 * 1024 * 1024,
      files: 1,
    },
  });

/*
|--------------------------------------------------------------------------
| Export
|--------------------------------------------------------------------------
*/

module.exports = {
  uploadFreshmanEligibilityCsv,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
};