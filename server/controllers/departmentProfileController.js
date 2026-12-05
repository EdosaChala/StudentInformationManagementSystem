const User = require("../models/User");

const {
  getAuthenticatedUser,
  getDepartments,
  getDepartmentProfile,
  updateDepartmentSettings,
} = require("../services/departmentProfileService");

/* =========================================================
   HELPERS
========================================================= */

/**
 * Supports the common JWT payload formats used by SIMS.
 */
function getUserId(req) {
  return (
    req.user?.id ||
    req.user?.userId ||
    req.user?.user_id ||
    null
  );
}

/**
 * Load the complete authenticated User record.
 */
async function loadAuthenticatedUser(req) {
  const userId = getUserId(req);

  if (!userId) {
    const error = new Error(
      "Authentication information is missing."
    );

    error.statusCode = 401;

    throw error;
  }

  return getAuthenticatedUser(userId);
}

/**
 * Centralized error response.
 */
function handleError(res, error, operation) {
  console.error(
    `Department Profile ${operation} Error:`,
    error
  );

  return res.status(
    Number(error?.statusCode) || 500
  ).json({
    success: false,
    message:
      error?.message ||
      "An unexpected server error occurred.",
  });
}

/* =========================================================
   GET /api/department-profile/departments
========================================================= */

/**
 * Returns departments visible to the authenticated user.
 *
 * ADMIN
 * REGISTRAR
 * COLLEGE
 *     -> all departments
 *
 * DEPARTMENT_HEAD
 * LECTURE
 * STUDENT
 *     -> their own department
 */
async function listDepartments(req, res) {
  try {
    const user =
      await loadAuthenticatedUser(req);

    const departments =
      await getDepartments(user);

    return res.status(200).json({
      success: true,
      message:
        "Departments loaded successfully.",
      count: departments.length,
      data: departments,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "List Departments"
    );
  }
}

/* =========================================================
   GET /api/department-profile/me
========================================================= */

/**
 * Automatically resolves the department belonging
 * to the currently authenticated user.
 *
 * This is the preferred endpoint for:
 * Faculty
 * Department Head
 * Student
 */
async function getMyDepartmentProfile(
  req,
  res
) {
  try {
    const user =
      await loadAuthenticatedUser(req);

    const profile =
      await getDepartmentProfile(user);

    return res.status(200).json({
      success: true,
      message:
        "Your department profile was loaded successfully.",
      data: profile,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Get My Department Profile"
    );
  }
}

/* =========================================================
   GET /api/department-profile/:departmentId
========================================================= */

/**
 * Loads a specific department.
 *
 * ADMIN / REGISTRAR / COLLEGE
 *     may request a department explicitly.
 *
 * DEPARTMENT_HEAD / LECTURE / STUDENT
 *     may only request their own department.
 */
async function getSpecificDepartmentProfile(
  req,
  res
) {
  try {
    const user =
      await loadAuthenticatedUser(req);

    const {
      departmentId,
    } = req.params;

    const profile =
      await getDepartmentProfile(
        user,
        departmentId
      );

    return res.status(200).json({
      success: true,
      message:
        "Department profile loaded successfully.",
      data: profile,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Get Department Profile"
    );
  }
}

/* =========================================================
   PATCH /api/department-profile/:departmentId/settings
========================================================= */

/**
 * Updates administrative department settings.
 *
 * Only ADMIN and REGISTRAR are allowed.
 *
 * Expected body:
 *
 * {
 *   "minimumPassingGrade": 2.0,
 *   "gradingScale": "STANDARD_4_POINT",
 *   "registrationPolicy": "TERM_CONTROLLED",
 *   "remarks": "..."
 * }
 */
async function updateDepartmentSettingsController(
  req,
  res
) {
  try {
    const user =
      await loadAuthenticatedUser(req);

    const {
      departmentId,
    } = req.params;

    const payload =
      req.body || {};

    const profile =
      await updateDepartmentSettings(
        user,
        departmentId,
        payload
      );

    return res.status(200).json({
      success: true,
      message:
        "Department settings updated successfully.",
      data: profile,
    });
  } catch (error) {
    return handleError(
      res,
      error,
      "Update Department Settings"
    );
  }
}

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
  listDepartments,
  getMyDepartmentProfile,
  getSpecificDepartmentProfile,
  updateDepartmentSettingsController,
};