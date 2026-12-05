
const express = require("express");

const {
  getAllEnrollments,
  getMyEnrollments,
  createEnrollment,
  getEnrollmentById,
  updateEnrollment,
  deleteEnrollment,
  getLateRegistrations,
  updatePenaltyStatus,
} = require("../controllers/enrollmentController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Student's own registrations
|--------------------------------------------------------------------------
*/

router.get(
  "/me",
  authenticateToken,
  authorizeRoles("STUDENT"),
  getMyEnrollments
);

/*
|--------------------------------------------------------------------------
| Late registrations (penalty students)
|--------------------------------------------------------------------------
*/

router.get(
  "/late",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  getLateRegistrations
);

/*
|--------------------------------------------------------------------------
| Update penalty status
|--------------------------------------------------------------------------
*/

router.put(
  "/:id/penalty-status",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  updatePenaltyStatus
);

/*
|--------------------------------------------------------------------------
| Create registration
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "STUDENT"
  ),
  createEnrollment
);

/*
|--------------------------------------------------------------------------
| All registrations
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE"
  ),
  getAllEnrollments
);

/*
|--------------------------------------------------------------------------
| Single registration
|--------------------------------------------------------------------------
*/

router.get(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getEnrollmentById
);

/*
|--------------------------------------------------------------------------
| Update registration
|--------------------------------------------------------------------------
*/

router.put(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateEnrollment
);

/*
|--------------------------------------------------------------------------
| Delete registration
|--------------------------------------------------------------------------
*/

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  deleteEnrollment
);

module.exports = router;

