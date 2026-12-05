const express = require("express");

const {
  getStudentTranscript,
  getMyTranscript,
} = require("../controllers/transcriptController");

const {
  generateTranscriptPdf,
  generateMyTranscriptPdf,
} = require("../controllers/transcriptPdfController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| STUDENT - VIEW OWN TRANSCRIPT
|--------------------------------------------------------------------------
| GET /api/transcripts/me
|--------------------------------------------------------------------------
*/

router.get(
  "/me",
  authenticateToken,
  authorizeRoles("STUDENT"),
  getMyTranscript
);

/*
|--------------------------------------------------------------------------
| STUDENT - DOWNLOAD OWN PDF TRANSCRIPT
|--------------------------------------------------------------------------
| GET /api/transcripts/me/pdf
|--------------------------------------------------------------------------
*/

router.get(
  "/me/pdf",
  authenticateToken,
  authorizeRoles("STUDENT"),
  generateMyTranscriptPdf
);

/*
|--------------------------------------------------------------------------
| STAFF - VIEW STUDENT TRANSCRIPT
|--------------------------------------------------------------------------
| GET /api/transcripts/student/:studentId
|--------------------------------------------------------------------------
*/

router.get(
  "/student/:studentId",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  getStudentTranscript
);

/*
|--------------------------------------------------------------------------
| STAFF - DOWNLOAD STUDENT PDF TRANSCRIPT
|--------------------------------------------------------------------------
| GET /api/transcripts/student/:studentId/pdf
|--------------------------------------------------------------------------
*/

router.get(
  "/student/:studentId/pdf",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  generateTranscriptPdf
);

/*
|--------------------------------------------------------------------------
| EXPORT ROUTER
|--------------------------------------------------------------------------
*/

module.exports = router;
