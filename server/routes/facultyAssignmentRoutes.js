const express = require("express");
const router = express.Router();

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const {
  listMyAssignments,
  assignFacultyToDepartment,
} = require("../controllers/facultyAssignmentController");

/* =========================================================
   All routes require authentication
========================================================= */

router.use(authenticateToken);

/* =========================================================
   GET /api/faculty-assignments/mine
========================================================= */

router.get(
  "/mine",
  authorizeRoles("LECTURE"),
  listMyAssignments
);

router.patch(
  "/faculty/:id/department",
  authorizeRoles("ADMIN", "REGISTRAR"),
  assignFacultyToDepartment
);

module.exports = router;
