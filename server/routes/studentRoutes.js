const express = require("express");

const {
  createStudent,
  getAllStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
} = require("../controllers/studentController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();


/*
|--------------------------------------------------------------------------
| CREATE STUDENT
|--------------------------------------------------------------------------
|
| Only ADMIN and REGISTRAR can create official student records.
|
| Department Heads and Faculty should not directly create university
| student records through this endpoint.
|
| Student creation/placement should be controlled centrally so the
| academic hierarchy remains consistent.
|
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  createStudent
);


/*
|--------------------------------------------------------------------------
| GET STUDENTS
|--------------------------------------------------------------------------
|
| The same endpoint is intentionally used for all supported roles.
|
| The controller applies the actual data scope:
|
| ADMIN
|     -> all university students
|
| REGISTRAR
|     -> all university students
|
| DEPARTMENT_HEAD
|     -> students in own department only
|
| LECTURE
|     -> students in own department only
|
| COLLEAGUE_DEAN
|     -> students whose current assigned department belongs to
|        the Dean's college; legacy profiles without a department
|        assignment fall back to their program department
|
| STUDENT
|     -> own student profile only
|
| The frontend must never be responsible for this restriction.
|
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "COLLEAGUE_DEAN",
    "STUDENT"
  ),
  getAllStudents
);


/*
|--------------------------------------------------------------------------
| DEPARTMENT STUDENTS
|--------------------------------------------------------------------------
|
| Explicit department-scoped endpoint.
|
| Useful for:
|
| - Department Head dashboard
| - Faculty student list
| - Course-slip generation
| - Department reports
|
| It still uses getAllStudents so there is only ONE source of
| department-scope authorization logic.
|
|--------------------------------------------------------------------------
*/

router.get(
  "/department",
  authenticateToken,
  authorizeRoles(
    "DEPARTMENT_HEAD",
    "LECTURE"
  ),
  getAllStudents
);


/*
|--------------------------------------------------------------------------
| GET ONE STUDENT
|--------------------------------------------------------------------------
|
| ADMIN
|     -> university-wide access
|
| REGISTRAR
|     -> university-wide access
|
| DEPARTMENT_HEAD
|     -> own department only
|
| LECTURE
|     -> own department only
|
| STUDENT
|     -> own profile only
|
| The controller performs the second-level ownership check.
|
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
    "COLLEAGUE_DEAN",
    "STUDENT"
  ),
  getStudentById
);


/*
|--------------------------------------------------------------------------
| UPDATE STUDENT
|--------------------------------------------------------------------------
|
| ADMIN
|     -> university-wide
|
| REGISTRAR
|     -> university-wide
|
| DEPARTMENT_HEAD
|     -> students in own department
|
| LECTURE
|     -> NOT allowed
|
| STUDENT
|     -> NOT allowed
|
| The controller additionally validates the department scope.
|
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
  updateStudent
);


/*
|--------------------------------------------------------------------------
| DELETE STUDENT
|--------------------------------------------------------------------------
|
| Permanent deletion should be an ADMIN-only operation.
|
| In a real academic system, historical student records should
| normally be retained and the account/profile should be made
| inactive instead of physically deleting academic history.
|
|--------------------------------------------------------------------------
*/

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN"
  ),
  deleteStudent
);


module.exports = router;
