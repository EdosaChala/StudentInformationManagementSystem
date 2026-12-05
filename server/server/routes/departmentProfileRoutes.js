const express = require("express");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const controller = require(
  "../controllers/departmentProfileController"
);

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Role Authorization
|--------------------------------------------------------------------------
*/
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
        message: "User role could not be determined.",
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to access this resource.",
      });
    }

    next();
  };
}

/*
|--------------------------------------------------------------------------
| Roles Allowed to View Department Information
|--------------------------------------------------------------------------
*/
const READ_ROLES = [
  "ADMIN",
  "REGISTRAR",
  "DEPARTMENT_HEAD",
  "LECTURE",
  "STUDENT",
];

/*
|--------------------------------------------------------------------------
| GET /api/department-head/department-profile/departments
|--------------------------------------------------------------------------
*/
router.get(
  "/departments",
  authenticateToken,
  allowRoles(...READ_ROLES),
  controller.listDepartments
);

/*
|--------------------------------------------------------------------------
| GET /api/department-head/department-profile/me
|--------------------------------------------------------------------------
*/
router.get(
  "/me",
  authenticateToken,
  allowRoles(...READ_ROLES),
  controller.getMyDepartmentProfile
);

/*
|--------------------------------------------------------------------------
| GET /api/department-head/department-profile/:departmentId
|--------------------------------------------------------------------------
*/
router.get(
  "/:departmentId",
  authenticateToken,
  allowRoles(...READ_ROLES),
  controller.getDepartmentProfile
);

/*
|--------------------------------------------------------------------------
| PATCH /api/department-head/department-profile/:departmentId/settings
|--------------------------------------------------------------------------
*/
router.patch(
  "/:departmentId/settings",
  authenticateToken,
  allowRoles(
    "ADMIN",
    "REGISTRAR"
  ),
  controller.updateDepartmentSettings
);

module.exports = router;