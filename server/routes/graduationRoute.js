const express = require("express");

const router = express.Router();

const {
  getEligibility,
  getMyEligibility,
  applyForGraduation,
  getMyApplication,
  listApplications,
  updateApplicationStatus,
  refreshEligibility,
} = require("../controllers/graduationController");

// Flexible compatibility with the authentication middleware
// already used in the project.
const authModule = require("../middleware/authMiddleware");

const authenticateToken =
  authModule.authenticateToken ||
  authModule.verifyToken ||
  authModule.authenticate ||
  (typeof authModule === "function" ? authModule : null);

const authorizeRoles =
  authModule.authorizeRoles ||
  authModule.authorize;

if (!authenticateToken) {
  throw new Error(
    "Authentication middleware function could not be found in middleware/authMiddleware.js"
  );
}

if (!authorizeRoles) {
  throw new Error(
    "authorizeRoles function could not be found in middleware/authMiddleware.js"
  );
}

/*
  Student
  View own graduation eligibility
*/
router.get(
  "/me/eligibility",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "STUDENT"
  ),
  getMyEligibility
);

/*
  Student
  View own graduation application
*/
router.get(
  "/me/application",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "STUDENT"
  ),
  getMyApplication
);

/*
  Student
  Submit graduation application
*/
router.post(
  "/apply",
  authenticateToken,
  authorizeRoles("STUDENT"),
  applyForGraduation
);

/*
  Staff
  Check eligibility for a specific student
*/
router.get(
  "/eligibility/:studentId",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  getEligibility
);

/*
  Staff
  View all graduation applications
*/
router.get(
  "/applications",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  listApplications
);

/*
  Staff
  Update application status
*/
router.put(
  "/applications/:id/status",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateApplicationStatus
);

/*
  Staff
  Recalculate eligibility
*/
router.post(
  "/applications/:id/refresh",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  refreshEligibility
);

module.exports = router;