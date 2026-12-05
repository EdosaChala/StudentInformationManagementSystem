
const express = require("express");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const {
  getMyAcademicPlacement,
  getStudentAcademicPlacement,
  getAllStudentAcademicPlacements,
  getAvailablePrograms,
  getProgramCurricula,
  assignStudentAcademicPlacement,
  removeStudentAcademicPlacement,
} = require("../controllers/studentAcademicController");
const {
  getMyProgression,
  saveMyPreferences,
  listProgressionCandidates,
  listDepartmentCapacities,
  updateDepartmentCapacity,
  allocateDepartments,
  assignDepartmentManually,
} = require("../controllers/freshmanProgressionController");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Student Academic Placement Routes
|--------------------------------------------------------------------------
|
| Base URL:
| /api/student-academic
|
*/

/*
|--------------------------------------------------------------------------
| GET CURRENT STUDENT'S ACADEMIC PLACEMENT
|--------------------------------------------------------------------------
|
| Students can view their own placement.
|
| GET /api/student-academic/me
|
*/

router.get(
  "/me",
  authenticateToken,
  authorizeRoles(
    "STUDENT",
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  getMyAcademicPlacement
);

router.get(
  "/progression/me",
  authenticateToken,
  authorizeRoles("STUDENT"),
  getMyProgression
);

router.put(
  "/progression/me/preferences",
  authenticateToken,
  authorizeRoles("STUDENT"),
  saveMyPreferences
);

router.get(
  "/progression",
  authenticateToken,
  authorizeRoles("ADMIN", "REGISTRAR", "DEPARTMENT_HEAD"),
  listProgressionCandidates
);

router.get(
  "/progression/capacities",
  authenticateToken,
  authorizeRoles("ADMIN", "REGISTRAR", "DEPARTMENT_HEAD"),
  listDepartmentCapacities
);

router.put(
  "/progression/capacities/:departmentId",
  authenticateToken,
  authorizeRoles("ADMIN", "REGISTRAR"),
  updateDepartmentCapacity
);

router.post(
  "/progression/allocate",
  authenticateToken,
  authorizeRoles("ADMIN", "REGISTRAR"),
  allocateDepartments
);

router.put(
  "/progression/:studentId/department",
  authenticateToken,
  authorizeRoles("ADMIN", "REGISTRAR"),
  assignDepartmentManually
);

/*
|--------------------------------------------------------------------------
| GET ALL STUDENT ACADEMIC PLACEMENTS
|--------------------------------------------------------------------------
|
| Used by authorized staff for management/search.
|
| GET /api/student-academic
|
*/

router.get(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  getAllStudentAcademicPlacements
);

/*
|--------------------------------------------------------------------------
| GET AVAILABLE PROGRAMS
|--------------------------------------------------------------------------
|
| GET /api/student-academic/programs
|
*/

router.get(
  "/programs",
  authenticateToken,
  authorizeRoles(
    "STUDENT",
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  getAvailablePrograms
);

/*
|--------------------------------------------------------------------------
| GET CURRICULA FOR A PROGRAM
|--------------------------------------------------------------------------
|
| GET /api/student-academic/programs/:programId/curricula
|
*/

router.get(
  "/programs/:programId/curricula",
  authenticateToken,
  authorizeRoles(
    "STUDENT",
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  getProgramCurricula
);

/*
|--------------------------------------------------------------------------
| GET SPECIFIC STUDENT PLACEMENT
|--------------------------------------------------------------------------
|
| IMPORTANT:
| This route comes after /me and /programs routes so that
| "me" and "programs" are not interpreted as student IDs.
|
| GET /api/student-academic/student/:studentId
|
*/

router.get(
  "/student/:studentId",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  getStudentAcademicPlacement
);

/*
|--------------------------------------------------------------------------
| ASSIGN / UPDATE STUDENT ACADEMIC PLACEMENT
|--------------------------------------------------------------------------
|
| PUT /api/student-academic/student/:studentId
|
| Body:
|
| {
|   "programId": 3,
|   "curriculumId": 3
| }
|
*/

router.put(
  "/student/:studentId",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  assignStudentAcademicPlacement
);

/*
|--------------------------------------------------------------------------
| REMOVE STUDENT ACADEMIC PLACEMENT
|--------------------------------------------------------------------------
|
| DELETE /api/student-academic/student/:studentId
|
*/

router.delete(
  "/student/:studentId",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  removeStudentAcademicPlacement
);

module.exports = router;
