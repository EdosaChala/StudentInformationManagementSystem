const express = require("express");

const {
  createFreshmanApplication,
  getFreshmanApplication,
  getFreshmanApplications,
  changeFreshmanApplicationStatus,
  verifyFreshmanDocument,
} = require("../controllers/freshmanRegistrationController");

const {
  uploadFreshmanDocuments,
} = require("../middleware/uploadMiddleware");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| PUBLIC FRESHMAN REGISTRATION
|--------------------------------------------------------------------------
|
| This endpoint must remain public because a new freshman applicant
| does not have a JWT token yet.
|
| Full URL:
| POST /api/freshman/register
|
|--------------------------------------------------------------------------
*/

router.post(
  "/register",
  uploadFreshmanDocuments,
  createFreshmanApplication
);

/*
|--------------------------------------------------------------------------
| PROTECTED FRESHMAN APPLICATION MANAGEMENT
|--------------------------------------------------------------------------
|
| Everything below this point requires:
|
| 1. Valid JWT authentication
| 2. ADMIN or REGISTRAR role
|
|--------------------------------------------------------------------------
*/

router.use(authenticateToken);

router.use(
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  )
);

/*
|--------------------------------------------------------------------------
| GET ALL FRESHMAN APPLICATIONS
|--------------------------------------------------------------------------
|
| Used by the ADMIN/REGISTRAR Freshman Applications page.
|
| GET /api/freshman/applications
|
|--------------------------------------------------------------------------
*/

router.get(
  "/applications",
  getFreshmanApplications
);

/*
|--------------------------------------------------------------------------
| GET ONE FRESHMAN APPLICATION
|--------------------------------------------------------------------------
|
| Includes the application's submitted information and documents.
|
| GET /api/freshman/applications/:id
|
|--------------------------------------------------------------------------
*/

router.get(
  "/applications/:id",
  getFreshmanApplication
);

/*
|--------------------------------------------------------------------------
| APPROVE / REJECT FRESHMAN APPLICATION
|--------------------------------------------------------------------------
|
| PATCH /api/freshman/applications/:id/status
|
| Expected body examples:
|
| Approve:
| {
|   "status": "APPROVED",
|   "reviewedBy": 1
| }
|
| Reject:
| {
|   "status": "REJECTED",
|   "rejectionReason": "Invalid national examination result",
|   "reviewedBy": 1
| }
|
|--------------------------------------------------------------------------
*/

router.patch(
  "/applications/:id/status",
  changeFreshmanApplicationStatus
);

/*
|--------------------------------------------------------------------------
| VERIFY A FRESHMAN DOCUMENT
|--------------------------------------------------------------------------
|
| PATCH /api/freshman/documents/:documentId/verify
|
|--------------------------------------------------------------------------
*/

router.patch(
  "/documents/:documentId/verify",
  verifyFreshmanDocument
);

module.exports = router;