const express = require("express");

const {
  createGrade,
  getAllGrades,
  getGradeById,
  updateGrade,
  getCourseAssessmentMethod,
  saveCourseAssessmentMethod,
} = require("../controllers/gradeController");
const { submitCourseGrades } = require("../controllers/gradeSubmissionController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

router.post(
  "/submit-course",
  authenticateToken,
  authorizeRoles("LECTURE"),
  submitCourseGrades
);

/*
|--------------------------------------------------------------------------
| CREATE GRADE DRAFT
|--------------------------------------------------------------------------
|
| Faculty only.
|
| The Faculty does not immediately create an official grade.
| A new grade starts as:
|
|     DRAFT
|
| The assessment workflow will then populate the assessment
| scores before publication.
|
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  authenticateToken,
  authorizeRoles("LECTURE"),
  createGrade
);


/*
|--------------------------------------------------------------------------
| GET GRADES
|--------------------------------------------------------------------------
|
| ADMIN
| REGISTRAR
| DEPARTMENT_HEAD
| LECTURE
|
| The controller applies the actual data scope:
|
| ADMIN/REGISTRAR
|     → university-wide
|
| DEPARTMENT_HEAD
|     → own department only
|
| LECTURE
|     → own grades / assigned academic scope
|
| IMPORTANT:
| Authorization is enforced again inside the controller.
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
    "LECTURE"
  ),
  getAllGrades
);

router.get(
  "/courses/:courseId/assessment-method",
  authenticateToken,
  authorizeRoles("LECTURE"),
  getCourseAssessmentMethod
);

router.put(
  "/courses/:courseId/assessment-method",
  authenticateToken,
  authorizeRoles("LECTURE"),
  saveCourseAssessmentMethod
);


/*
|--------------------------------------------------------------------------
| GET ONE GRADE
|--------------------------------------------------------------------------
|
| Authorized academic users can request a grade.
|
| The controller performs the second-level ownership/
| department check before returning it.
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
    "LECTURE"
  ),
  getGradeById
);


/*
|--------------------------------------------------------------------------
| UPDATE GRADE
|--------------------------------------------------------------------------
|
| LECTURE ONLY
|
| Faculty may update:
|
|     DRAFT
|     RETURNED
|
| Faculty cannot directly update:
|
|     PUBLISHED
|     SENT_TO_DEPARTMENT_HEAD
|     APPROVED
|
| APPROVED grades require the separate GradeChangeRequest
| workflow.
|
|--------------------------------------------------------------------------
*/

router.put(
  "/:id",
  authenticateToken,
  authorizeRoles("LECTURE"),
  updateGrade
);


/*
|--------------------------------------------------------------------------
| OPTIONAL PATCH SUPPORT
|--------------------------------------------------------------------------
|
| PATCH is useful for modern frontend applications when only
| one or two fields are being changed.
|
| It uses the exact same controller security rules as PUT.
|
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id",
  authenticateToken,
  authorizeRoles("LECTURE"),
  updateGrade
);


module.exports = router;
