const express = require("express");

const {
  registerCourse,
  bulkRegisterCourses,
  getAllRegistrations,
  getRegistrationById,
  getStudentRegistrations,
  dropRegistration,
  updateRegistrationStatus,
} = require("../controllers/registrationController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const {
  lookupStudentId,
  registerSemester,
} = require("../controllers/semesterRegistrationController");

const router = express.Router();

router.post(
  "/semester/lookup",
  authenticateToken,
  authorizeRoles("STUDENT"),
  lookupStudentId
);

router.post(
  "/semester/register",
  authenticateToken,
  authorizeRoles("STUDENT"),
  registerSemester
);

/* =========================================================
   CREATE SINGLE REGISTRATION

   STUDENT
     → registers for himself/herself

   ADMIN / REGISTRAR
     → can register a student

   DEPARTMENT_HEAD
     → can register students in own department
========================================================= */

router.post(
  "/",
  authenticateToken,
  authorizeRoles(
    "STUDENT",
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  registerCourse
);

/* =========================================================
   BULK REGISTRATION

   Used by ADMIN / REGISTRAR for registering several
   course sections for one student.
========================================================= */

router.post(
  "/bulk",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  bulkRegisterCourses
);

/* =========================================================
   GET MY REGISTRATIONS

   Student gets only his/her own registrations.

   Example:
   GET /api/registrations/my
========================================================= */

router.get(
  "/my",
  authenticateToken,
  authorizeRoles(
    "STUDENT"
  ),
  getStudentRegistrations
);

/* =========================================================
   GET STUDENT REGISTRATIONS

   Example:
   GET /api/registrations/student/1

   ADMIN
   REGISTRAR
   DEPARTMENT_HEAD

   Department Head access can later be reinforced by
   department-level controller validation.
========================================================= */

router.get(
  "/student/:studentId",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  getStudentRegistrations
);

/* =========================================================
   GET ALL REGISTRATIONS

   ADMIN       → all registrations
   REGISTRAR   → all registrations
   DEPARTMENT_HEAD
               → own department
   LECTURE     → own department
   STUDENT     → own registrations

   The controller performs the detailed ownership
   and department filtering.
========================================================= */

router.get(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getAllRegistrations
);

/* =========================================================
   GET ONE REGISTRATION

   Example:
   GET /api/registrations/25
========================================================= */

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
  getRegistrationById
);

/* =========================================================
   DROP REGISTRATION

   Student can drop his/her own registration.

   ADMIN / REGISTRAR can also perform administrative
   registration changes if needed.

   Department Head is not given direct drop permission
   here.
========================================================= */

router.patch(
  "/:id/drop",
  authenticateToken,
  authorizeRoles(
    "STUDENT",
    "ADMIN",
    "REGISTRAR"
  ),
  dropRegistration
);

/* =========================================================
   UPDATE REGISTRATION STATUS

   ADMIN / REGISTRAR only.

   Example:
   PATCH /api/registrations/25/status

   Body:
   {
     "status": "COMPLETED"
   }
========================================================= */

router.patch(
  "/:id/status",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  updateRegistrationStatus
);

/* =========================================================
   DELETE / DROP COMPATIBILITY

   Some older frontend code may send DELETE.

   It is mapped to the same safe drop operation rather
   than physically deleting enrollment history.
========================================================= */

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "STUDENT",
    "ADMIN",
    "REGISTRAR"
  ),
  dropRegistration
);

/* =========================================================
   EXPORT ROUTER
========================================================= */

module.exports = router;
