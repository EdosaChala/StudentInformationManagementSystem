const express = require("express");

const {
  getFreshmanEligibilityRecords,
  previewFreshmanEligibilityCsv,
  importFreshmanEligibilityCsv,
} = require("../controllers/freshmanEligibilityImportController");

const {
  uploadFreshmanEligibilityCsv,
} = require("../middleware/csvUploadMiddleware");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
|
| Only authenticated users can access the eligibility import system.
|
|--------------------------------------------------------------------------
*/

router.use(authenticateToken);

/*
|--------------------------------------------------------------------------
| Authorization
|--------------------------------------------------------------------------
|
| Only ADMIN and REGISTRAR may manage the official freshman
| eligibility list.
|
|--------------------------------------------------------------------------
*/

router.use(
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  )
);

router.get(
  "/records",
  getFreshmanEligibilityRecords
);

/*
|--------------------------------------------------------------------------
| PREVIEW CSV
|--------------------------------------------------------------------------
|
| POST /api/freshman-eligibility/preview
|
| Important:
| This only validates the CSV.
| It does NOT modify the database.
|
|--------------------------------------------------------------------------
*/

router.post(
  "/preview",
  uploadFreshmanEligibilityCsv.single("file"),
  previewFreshmanEligibilityCsv
);

/*
|--------------------------------------------------------------------------
| IMPORT CSV
|--------------------------------------------------------------------------
|
| POST /api/freshman-eligibility/import
|
| This validates the CSV again and then imports it into
| freshman_eligibilities inside a database transaction.
|
|--------------------------------------------------------------------------
*/

router.post(
  "/import",
  uploadFreshmanEligibilityCsv.single("file"),
  importFreshmanEligibilityCsv
);

module.exports = router;
