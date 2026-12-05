
const express = require("express");

const {
  getFacultyRoster,
  enterGrade,
  createGradeChangeRequest,
  getGradeChangeRequests,
  approveGradeChangeRequest,
  rejectGradeChangeRequest,
  manuallyLockGrade,
} = require("../controllers/gradeGovernanceController");
const {
  getSubmittedCourseGrades,
  reviewCourseSubmission,
} = require("../controllers/gradeSubmissionController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router =
  express.Router();

router.use(
  authenticateToken
);

router.get(
  "/submissions",
  authorizeRoles("ADMIN", "REGISTRAR", "DEPARTMENT_HEAD"),
  getSubmittedCourseGrades
);

router.patch(
  "/submissions/:courseId/review",
  authorizeRoles("ADMIN", "REGISTRAR", "DEPARTMENT_HEAD"),
  reviewCourseSubmission
);

/*
|--------------------------------------------------------------------------
| Faculty roster
|--------------------------------------------------------------------------
*/

router.get(
  "/roster",
  authorizeRoles(
    "LECTURE"
  ),
  getFacultyRoster
);

/*
|--------------------------------------------------------------------------
| Enter grade
|--------------------------------------------------------------------------
*/

router.post(
  "/grades",
  authorizeRoles(
    "LECTURE"
  ),
  enterGrade
);

/*
|--------------------------------------------------------------------------
| Submit change request
|--------------------------------------------------------------------------
*/

router.post(
  "/grades/:gradeId/change-requests",
  authorizeRoles(
    "LECTURE"
  ),
  createGradeChangeRequest
);

/*
|--------------------------------------------------------------------------
| View requests
|--------------------------------------------------------------------------
*/

router.get(
  "/change-requests",
  authorizeRoles(
    "LECTURE",
    "ADMIN",
    "REGISTRAR"
  ),
  getGradeChangeRequests
);

/*
|--------------------------------------------------------------------------
| Approve
|--------------------------------------------------------------------------
*/

router.patch(
  "/change-requests/:id/approve",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  approveGradeChangeRequest
);

/*
|--------------------------------------------------------------------------
| Reject
|--------------------------------------------------------------------------
*/

router.patch(
  "/change-requests/:id/reject",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  rejectGradeChangeRequest
);

/*
|--------------------------------------------------------------------------
| Manual lock
|--------------------------------------------------------------------------
*/

router.patch(
  "/grades/:gradeId/lock",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  manuallyLockGrade
);

module.exports = router;
