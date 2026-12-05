const express = require("express");

const {
  createFreshmanApplication,
  getFreshmanApplication,
  getFreshmanApplications,
  changeFreshmanApplicationStatus,
  verifyFreshmanDocument,
} = require("../controllers/freshmanRegistrationController");

const {
  uploadStudentDocuments,
} = require("../middleware/uploadMiddleware");

const router = express.Router();

router.post(
  "/register",
  uploadStudentDocuments,
  createFreshmanApplication
);

router.get(
  "/applications",
  getFreshmanApplications
);

router.get(
  "/applications/:id",
  getFreshmanApplication
);

router.patch(
  "/applications/:id/status",
  changeFreshmanApplicationStatus
);

router.patch(
  "/documents/:documentId/verify",
  verifyFreshmanDocument
);

module.exports = router;