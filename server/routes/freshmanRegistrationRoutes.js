const express = require("express");

const {
  getFreshmanRegistrationInfo,
  getLateFreshmanRegistrations,
  updateFreshmanPenaltyStatus,
  createFreshmanApplication,
  getFreshmanApplication,
  getFreshmanApplications,
  changeFreshmanApplicationStatus,
  verifyFreshmanDocument,
  viewFreshmanDocument,
} = require("../controllers/freshmanRegistrationController");

const {
  checkFreshmanEligibility,
} = require("../controllers/freshmanEligibilityController");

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
*/

/*
 * Verify National ID before the student starts registration.
 */
router.get(
  "/eligibility/:nationalId",
  checkFreshmanEligibility
);

router.get(
  "/registration-info",
  getFreshmanRegistrationInfo
);

/*
 * Submit freshman registration.
 */
router.post(
  "/register",
  uploadFreshmanDocuments,
  createFreshmanApplication
);

/*
|--------------------------------------------------------------------------
| ADMIN / REGISTRAR FRESHMAN MANAGEMENT
|--------------------------------------------------------------------------
*/

router.use(authenticateToken);

router.use(
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  )
);

router.get(
  "/late-registrations",
  getLateFreshmanRegistrations
);

router.put(
  "/applications/:id/penalty-status",
  updateFreshmanPenaltyStatus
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

router.get(
  "/documents/:documentId/view",
  viewFreshmanDocument
);

module.exports = router;
