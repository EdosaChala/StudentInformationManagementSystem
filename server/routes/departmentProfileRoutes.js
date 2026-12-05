const express = require("express");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const controller = require(
  "../controllers/departmentProfileController"
);

const router = express.Router();

/* =========================================================
   ROLE AUTHORIZATION
========================================================= */

function allowRoles(...allowedRoles) {
  return (req, res, next) => {
    const role = String(
      req.user?.role || ""
    )
      .trim()
      .toUpperCase();

    if (!role) {
      return res.status(401).json({
        success: false,
        message:
          "User role could not be determined.",
      });
    }

    if (
      !allowedRoles.includes(role)
    ) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to access this resource.",
      });
    }

    next();
  };
}

/* =========================================================
   READ ROLES
========================================================= */

const READ_ROLES = [
  "ADMIN",
  "REGISTRAR",
  "COLLEAGUE_DEAN",
  "DEPARTMENT_HEAD",
  "LECTURE",
  "STUDENT",
];

/* =========================================================
   LIST DEPARTMENTS
========================================================= */

/**
 * GET /api/department-profile/departments
 *
 * ADMIN       -> all
 * REGISTRAR   -> all
 * COLLEGE     -> own college
 * DH          -> own
 * LECTURE     -> own
 * STUDENT     -> own
 */
router.get(
  "/departments",
  authenticateToken,
  allowRoles(...READ_ROLES),
  controller.listDepartments
);

/* =========================================================
   CURRENT USER DEPARTMENT
========================================================= */

/**
 * GET /api/department-profile/me
 *
 * Automatically determines the department
 * associated with the current user.
 */
router.get(
  "/me",
  authenticateToken,
  allowRoles(...READ_ROLES),
  controller.getMyDepartmentProfile
);

/* =========================================================
   SPECIFIC DEPARTMENT
========================================================= */

/**
 * GET /api/department-profile/:departmentId
 */
router.get(
  "/:departmentId",
  authenticateToken,
  allowRoles(...READ_ROLES),
  controller.getSpecificDepartmentProfile
);

/* =========================================================
   UPDATE SETTINGS
========================================================= */

/**
 * PATCH /api/department-profile/:departmentId/settings
 *
 * ADMIN / REGISTRAR only.
 *
 * The profile page itself remains view-only.
 */
router.patch(
  "/:departmentId/settings",
  authenticateToken,
  allowRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  controller.updateDepartmentSettingsController
);

/* =========================================================
   EXPORT
========================================================= */

module.exports = router;
