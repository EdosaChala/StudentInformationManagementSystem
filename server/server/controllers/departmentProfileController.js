const departmentProfileService = require(
  "../services/departmentProfileService"
);

function getUserId(req) {
  return req.user?.id || req.user?.userId;
}

function sendError(res, error) {
  console.error(
    "Department Profile Error:",
    error
  );

  return res.status(
    error.statusCode || 500
  ).json({
    success: false,
    message:
      error.message ||
      "Internal server error.",
  });
}

/**
 * GET /api/department-profile/departments
 *
 * Returns departments visible to the current user.
 */
async function listDepartments(req, res) {
  try {
    const userId = getUserId(req);

    const departments =
      await departmentProfileService.getDepartments(
        await require("../models/User").findByPk(
          userId
        )
      );

    return res.status(200).json({
      success: true,
      data: departments,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

/**
 * GET /api/department-profile/me
 *
 * Automatically resolves the user's department.
 */
async function getMyDepartmentProfile(
  req,
  res
) {
  try {
    const userId = getUserId(req);

    const User = require(
      "../models/User"
    );

    const user = await User.findByPk(
      userId
    );

    const profile =
      await departmentProfileService.getDepartmentProfile(
        user
      );

    return res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

/**
 * GET /api/department-profile/:departmentId
 */
async function getDepartmentProfile(
  req,
  res
) {
  try {
    const userId = getUserId(req);

    const User = require(
      "../models/User"
    );

    const user = await User.findByPk(
      userId
    );

    const profile =
      await departmentProfileService.getDepartmentProfile(
        user,
        req.params.departmentId
      );

    return res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

/**
 * PATCH /api/department-profile/:departmentId/settings
 *
 * ADMIN / REGISTRAR only.
 */
async function updateDepartmentSettings(
  req,
  res
) {
  try {
    const userId = getUserId(req);

    const User = require(
      "../models/User"
    );

    const user = await User.findByPk(
      userId
    );

    const profile =
      await departmentProfileService.updateDepartmentSettings(
        user,
        req.params.departmentId,
        req.body || {}
      );

    return res.status(200).json({
      success: true,
      message:
        "Department settings updated successfully.",
      data: profile,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

module.exports = {
  listDepartments,
  getMyDepartmentProfile,
  getDepartmentProfile,
  updateDepartmentSettings,
};