
const express = require("express");

const {
  getCourseSections,
  getCourseSectionById,
  createCourseSection,
  updateCourseSection,
  deleteCourseSection,
  openCourseSection,
  closeCourseSection,
} = require("../controllers/courseSectionController");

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

/*
|--------------------------------------------------------------------------
| VIEW
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getCourseSections
);

router.get(
  "/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getCourseSectionById
);

/*
|--------------------------------------------------------------------------
| CREATE
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  createCourseSection
);

/*
|--------------------------------------------------------------------------
| UPDATE
|--------------------------------------------------------------------------
*/

router.put(
  "/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateCourseSection
);

/*
|--------------------------------------------------------------------------
| OPEN
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/open",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  openCourseSection
);

/*
|--------------------------------------------------------------------------
| CLOSE
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/close",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  closeCourseSection
);

/*
|--------------------------------------------------------------------------
| DELETE
|--------------------------------------------------------------------------
*/

router.delete(
  "/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  deleteCourseSection
);

module.exports = router;
