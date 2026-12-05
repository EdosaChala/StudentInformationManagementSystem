
const express = require("express");

const {
  getAcademicStructure,

  getColleges,
  createCollege,
  updateCollege,
  deleteCollege,

  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,

  getPrograms,
  createProgram,
  updateProgram,
  deleteProgram,

  getCurricula,
  createCurriculum,
  updateCurriculum,
  deleteCurriculum,

  getCurriculumCourses,
  addCurriculumCourse,
  updateCurriculumCourse,
  deleteCurriculumCourse,
} = require("../controllers/academicStructureController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

router.use(authenticateToken);

/*
|--------------------------------------------------------------------------
| COMPLETE ACADEMIC STRUCTURE
|--------------------------------------------------------------------------
|
| GET /api/academic-structure
|
| Returns:
|
| College
|   └── Departments
|         └── Programs
|               └── Curricula
|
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
  getAcademicStructure
);

/*
|--------------------------------------------------------------------------
| COLLEGE ROUTES
|--------------------------------------------------------------------------
*/

/*
 * GET all colleges
 *
 * GET /api/academic-structure/colleges
 */

router.get(
  "/colleges",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getColleges
);

/*
 * CREATE college
 *
 * POST /api/academic-structure/colleges
 */

router.post(
  "/colleges",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  createCollege
);

/*
 * UPDATE college
 *
 * PUT /api/academic-structure/colleges/:id
 */

router.put(
  "/colleges/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateCollege
);

/*
 * DELETE college
 *
 * DELETE /api/academic-structure/colleges/:id
 */

router.delete(
  "/colleges/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  deleteCollege
);

/*
|--------------------------------------------------------------------------
| DEPARTMENT ROUTES
|--------------------------------------------------------------------------
*/

/*
 * GET departments
 *
 * Optional:
 *
 * ?collegeId=1
 *
 * GET /api/academic-structure/departments
 * GET /api/academic-structure/departments?collegeId=1
 */

router.get(
  "/departments",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getDepartments
);

/*
 * CREATE department
 *
 * POST /api/academic-structure/departments
 */

router.post(
  "/departments",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  createDepartment
);

/*
 * UPDATE department
 *
 * PUT /api/academic-structure/departments/:id
 */

router.put(
  "/departments/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateDepartment
);

/*
 * DELETE department
 *
 * DELETE /api/academic-structure/departments/:id
 */

router.delete(
  "/departments/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  deleteDepartment
);

/*
|--------------------------------------------------------------------------
| PROGRAM ROUTES
|--------------------------------------------------------------------------
*/

/*
 * GET programs
 *
 * Optional:
 *
 * ?departmentId=1
 *
 * GET /api/academic-structure/programs
 * GET /api/academic-structure/programs?departmentId=1
 */

router.get(
  "/programs",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getPrograms
);

/*
 * CREATE program
 *
 * POST /api/academic-structure/programs
 */

router.post(
  "/programs",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  createProgram
);

/*
 * UPDATE program
 *
 * PUT /api/academic-structure/programs/:id
 */

router.put(
  "/programs/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateProgram
);

/*
 * DELETE program
 *
 * DELETE /api/academic-structure/programs/:id
 */

router.delete(
  "/programs/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  deleteProgram
);

/*
|--------------------------------------------------------------------------
| CURRICULUM ROUTES
|--------------------------------------------------------------------------
*/

/*
 * GET curricula
 *
 * Optional:
 *
 * ?programId=1
 *
 * GET /api/academic-structure/curricula
 * GET /api/academic-structure/curricula?programId=1
 */

router.get(
  "/curricula",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getCurricula
);

/*
 * CREATE curriculum
 *
 * POST /api/academic-structure/curricula
 */

router.post(
  "/curricula",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  createCurriculum
);

/*
 * UPDATE curriculum
 *
 * PUT /api/academic-structure/curricula/:id
 */

router.put(
  "/curricula/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateCurriculum
);

/*
 * DELETE curriculum
 *
 * DELETE /api/academic-structure/curricula/:id
 */

router.delete(
  "/curricula/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  deleteCurriculum
);

/*
|--------------------------------------------------------------------------
| CURRICULUM COURSE ROUTES
|--------------------------------------------------------------------------
*/

/*
 * GET courses belonging to a curriculum
 *
 * GET /api/academic-structure/curricula/:curriculumId/courses
 */

router.get(
  "/curricula/:curriculumId/courses",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getCurriculumCourses
);

/*
 * ADD a course to a curriculum
 *
 * POST /api/academic-structure/curricula/:curriculumId/courses
 */

router.post(
  "/curricula/:curriculumId/courses",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  addCurriculumCourse
);

/*
 * UPDATE curriculum course
 *
 * PUT /api/academic-structure/curriculum-courses/:id
 */

router.put(
  "/curriculum-courses/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateCurriculumCourse
);

/*
 * REMOVE course from curriculum
 *
 * DELETE /api/academic-structure/curriculum-courses/:id
 */

router.delete(
  "/curriculum-courses/:id",
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  deleteCurriculumCourse
);

/*
|--------------------------------------------------------------------------
| EXPORT
|--------------------------------------------------------------------------
*/

module.exports = router;
