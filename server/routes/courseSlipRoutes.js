const express =
  require("express");

const {
  generateBatch,
  sendBatch,
  getBatches,
  getBatch,
  getMySlips,
  getMySlip,
  downloadPdf,
} =
  require(
    "../controllers/courseSlipController"
  );

const {
  authenticateToken,
} =
  require(
    "../middleware/authMiddleware"
  );

const {
  authorizeRoles,
} =
  require(
    "../middleware/roleMiddleware"
  );

const router =
  express.Router();

/* =========================================================
   STUDENT ROUTES
========================================================= */

router.get(
  "/my",
  authenticateToken,

  authorizeRoles(
    "STUDENT"
  ),

  getMySlips
);

/*
  Must come before /:id
*/

router.get(
  "/my/:id",
  authenticateToken,

  authorizeRoles(
    "STUDENT"
  ),

  getMySlip
);

router.get(
  "/my/:id/pdf",
  authenticateToken,

  authorizeRoles(
    "STUDENT"
  ),

  downloadPdf
);

/* =========================================================
   DEPARTMENT HEAD / ADMIN / REGISTRAR
========================================================= */

router.post(
  "/batches/generate",
  authenticateToken,

  authorizeRoles(
    "DEPARTMENT_HEAD",
    "ADMIN",
    "REGISTRAR"
  ),

  generateBatch
);

router.get(
  "/batches",
  authenticateToken,

  authorizeRoles(
    "DEPARTMENT_HEAD",
    "ADMIN",
    "REGISTRAR"
  ),

  getBatches
);

router.get(
  "/batches/:batchId",
  authenticateToken,

  authorizeRoles(
    "DEPARTMENT_HEAD",
    "ADMIN",
    "REGISTRAR"
  ),

  getBatch
);

router.post(
  "/batches/:batchId/send",
  authenticateToken,

  authorizeRoles(
    "DEPARTMENT_HEAD",
    "ADMIN",
    "REGISTRAR"
  ),

  sendBatch
);

/* =========================================================
   DOWNLOAD PDF (STUDENT OR STAFF)
========================================================= */

router.get(
  "/:id/pdf",
  authenticateToken,

  authorizeRoles(
    "DEPARTMENT_HEAD",
    "ADMIN",
    "REGISTRAR",
    "STUDENT"
  ),

  downloadPdf
);

module.exports =
  router;