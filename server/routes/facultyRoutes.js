const express = require("express");
const router = express.Router();

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const {
  getFaculty,
  getFacultyById,
  getFacultyAssignments,
} = require("../controllers/facultyController");

/* =========================================================
   All faculty routes require authentication
========================================================= */

router.use(authenticateToken);

/* =========================================================
   GET /api/faculty
========================================================= */

router.get(
  "/",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE"
  ),
  getFaculty
);

/* =========================================================
   GET /api/faculty/:id
========================================================= */

router.get(
  "/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE"
  ),
  getFacultyById
);

/* =========================================================
   GET /api/faculty/:id/assignments
========================================================= */

router.get(
  "/:id/assignments",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE"
  ),
  getFacultyAssignments
);

module.exports = router;