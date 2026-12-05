const express = require("express");

const router = express.Router();

/* =========================================================
   AUTHENTICATION / AUTHORIZATION
========================================================= */

const {
  authenticateToken
} = require("../middleware/authMiddleware");

const {
  authorizeRoles
} = require("../middleware/roleMiddleware");

/* =========================================================
   CONTROLLER
========================================================= */

const {
  getEligibility,
  getMyEligibility,
  applyForGraduation,
  getMyApplication,
  listApplications,
  updateApplicationStatus,
  refreshEligibility
} = require("../controllers/graduationController");

/*
|--------------------------------------------------------------------------
| STUDENT SELF-SERVICE
|--------------------------------------------------------------------------
|
| Only STUDENT accounts should use these endpoints because they resolve
| the student profile belonging to the authenticated account.
|
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| GET MY GRADUATION ELIGIBILITY
| GET /api/graduation/me/eligibility
|--------------------------------------------------------------------------
*/

router.get(
  "/me/eligibility",
  authenticateToken,
  authorizeRoles("STUDENT"),
  getMyEligibility
);

/*
|--------------------------------------------------------------------------
| GET MY GRADUATION APPLICATION
| GET /api/graduation/me/application
|--------------------------------------------------------------------------
*/

router.get(
  "/me/application",
  authenticateToken,
  authorizeRoles("STUDENT"),
  getMyApplication
);

/*
|--------------------------------------------------------------------------
| APPLY FOR GRADUATION
| POST /api/graduation/apply
|--------------------------------------------------------------------------
*/

router.post(
  "/apply",
  authenticateToken,
  authorizeRoles("STUDENT"),
  applyForGraduation
);

/*
|--------------------------------------------------------------------------
| ADMINISTRATIVE GRADUATION MANAGEMENT
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| GET STUDENT ELIGIBILITY
| GET /api/graduation/eligibility/:studentId
|--------------------------------------------------------------------------
|
| Administrative users can check a specific student's eligibility.
|
|--------------------------------------------------------------------------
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
|--------------------------------------------------------------------------
| GET ALL GRADUATION APPLICATIONS
| GET /api/graduation/applications
|--------------------------------------------------------------------------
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
|--------------------------------------------------------------------------
| UPDATE GRADUATION APPLICATION STATUS
| PUT /api/graduation/applications/:id/status
|--------------------------------------------------------------------------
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
|--------------------------------------------------------------------------
| REFRESH GRADUATION ELIGIBILITY
| POST /api/graduation/applications/:id/refresh
|--------------------------------------------------------------------------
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

/* =========================================================
   EXPORT ROUTER
========================================================= */

module.exports = router;