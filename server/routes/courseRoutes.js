const express = require("express");

const {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
} = require("../controllers/courseController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

/* =========================================================
   CREATE COURSE

   ADMIN
   REGISTRAR
   DEPARTMENT_HEAD

   Department Head access is further restricted by
   courseController.js to his/her own department.
========================================================= */

router.post(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  createCourse
);

/* =========================================================
   GET ALL COURSES

   ADMIN
   REGISTRAR
   DEPARTMENT_HEAD
   LECTURE
   STUDENT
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
  getCourses
);

/* =========================================================
   GET ONE COURSE

   ADMIN
   REGISTRAR
   DEPARTMENT_HEAD
   LECTURE
   STUDENT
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
  getCourseById
);

/* =========================================================
   UPDATE COURSE

   ADMIN
   REGISTRAR
   DEPARTMENT_HEAD

   Department Head can update only courses belonging
   to his/her own department.
========================================================= */

router.put(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateCourse
);

/* =========================================================
   PARTIAL UPDATE COURSE

   Supports frontend forms that update only selected
   fields instead of sending the complete course object.
========================================================= */

router.patch(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD"
  ),
  updateCourse
);

/* =========================================================
   DELETE COURSE

   Only ADMIN and REGISTRAR.

   Department Head should deactivate a course rather
   than physically deleting established academic data.
========================================================= */

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  deleteCourse
);

module.exports = router;