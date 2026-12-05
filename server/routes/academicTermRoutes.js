const express = require("express");

const {
  getAcademicTerms,
  getCurrentAcademicTerm,
  getAcademicTermById,
  createAcademicTerm,
  updateAcademicTerm,
  setCurrentAcademicTerm,
  deleteAcademicTerm,
} = require("../controllers/academicTermController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Read access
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
    "STUDENT"
  ),
  getAcademicTerms
);

router.get(
  "/current",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT"
  ),
  getCurrentAcademicTerm
);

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
  getAcademicTermById
);

/*
|--------------------------------------------------------------------------
| Management
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  createAcademicTerm
);

router.put(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  updateAcademicTerm
);

router.patch(
  "/:id/current",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  setCurrentAcademicTerm
);

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  deleteAcademicTerm
);

module.exports = router;