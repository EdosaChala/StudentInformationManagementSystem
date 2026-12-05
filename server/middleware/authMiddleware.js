 /*
 |---------------------------------------------------------------------------
 | AUTHENTICATION MIDDLEWARE
 |---------------------------------------------------------------------------
 |
 | Handles JWT authentication only.
 |
 | Role authorization is handled separately by:
 |
 |     middleware/roleMiddleware.js
 |
 | The authenticated user object contains:
 |
 |     req.user.id
 |     req.user.email
 |     req.user.role
 |     req.user.departmentId
 |
 | departmentId is especially important for:
 |
 |     Department Head
 |     Faculty
 |     Department Profile
 |     Course Management
 |     Course Slip Management
 |     Faculty Management
 |     Grade Governance
 |
 |---------------------------------------------------------------------------
 */

const {
  verifyToken,
} = require("../services/jwtService");
const User = require("../models/User");

/*
 |---------------------------------------------------------------------------
 | NORMALIZE ROLE
 |---------------------------------------------------------------------------
 */

function normalizeRole(role) {
  const normalized = String(role || "").trim().toUpperCase();
  if (normalized === "FACULTY") return "LECTURE";
  return normalized === "COLLEAGUE" ? "COLLEAGUE_DEAN" : normalized;
}

/*
 |---------------------------------------------------------------------------
 | NORMALIZE DEPARTMENT ID
 |---------------------------------------------------------------------------
 */

function normalizeDepartmentId(
  departmentId
) {
  if (
    departmentId === undefined ||
    departmentId === null ||
    departmentId === ""
  ) {
    return null;
  }

  const parsed =
    Number(departmentId);

  if (
    !Number.isInteger(parsed) ||
    parsed <= 0
  ) {
    return null;
  }

  return parsed;
}

function normalizeCollegeId(collegeId) {
  const parsed = Number(collegeId);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/*
 |---------------------------------------------------------------------------
 | AUTHENTICATE TOKEN
 |---------------------------------------------------------------------------
 */

async function authenticateToken(
  req,
  res,
  next
) {
  try {
    const authHeader =
      req.headers.authorization;

    /*
     * Expected:
     *
     * Authorization: Bearer <token>
     */

    if (
      !authHeader ||
      !authHeader.startsWith(
        "Bearer "
      )
    ) {
      return res.status(401).json({
        success: false,
        message:
          "Authentication token is required.",
      });
    }

    /*
     * Extract token
     */

    const token =
      authHeader
        .slice(7)
        .trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message:
          "Authentication token is required.",
      });
    }

    /*
     * Verify JWT
     */

    const decoded =
      verifyToken(token);

    /*
     * Basic JWT validation
     */

    if (
      !decoded ||
      !Number.isInteger(
        Number(decoded.id)
      ) ||
      !decoded.email ||
      !decoded.role
    ) {
      return res.status(401).json({
        success: false,
        message:
          "Invalid authentication token.",
      });
    }

    /*
     * Normalize values
     */

    const userId =
      Number(decoded.id);

    const currentUser = await User.findByPk(userId, {
      attributes: ["id", "email", "role", "departmentId", "collegeId"],
    });
    if (!currentUser) {
      return res.status(401).json({
        success: false,
        message: "The account for this authentication token no longer exists.",
      });
    }

    // Roles and organizational scope are authoritative in the database so
    // head reassignment takes effect immediately, even for existing tokens.
    const email = String(currentUser.email || decoded.email || "")
      .trim()
      .toLowerCase();
    const role = normalizeRole(currentUser.role);
    const departmentId = normalizeDepartmentId(currentUser.departmentId);
    const collegeId = normalizeCollegeId(currentUser.collegeId);

    /*
     * Validate supported roles.
     *
     * This is also verified by jwtService,
     * but keeping the check here provides an
     * additional protection layer.
     */

    const allowedRoles = [
      "ADMIN",
      "REGISTRAR",
      "DEPARTMENT_HEAD",
      "LECTURE",
      "STUDENT",
      "COLLEAGUE_DEAN",
    ];

    if (
      !allowedRoles.includes(role)
    ) {
      return res.status(401).json({
        success: false,
        message:
          "Invalid user role.",
      });
    }

    /*
     * Department-aware roles must have
     * a valid department.
     */

    const departmentRequiredRoles = [
      "DEPARTMENT_HEAD",
      "LECTURE",
    ];

    if (
      departmentRequiredRoles.includes(
        role
      ) &&
      !departmentId
    ) {
      return res.status(403).json({
        success: false,
        message:
          `${role} account is not assigned to a department.`,
      });
    }

    if (role === "COLLEAGUE_DEAN" && !collegeId) {
      return res.status(403).json({
        success: false,
        message: "COLLEAGUE DEAN account is not assigned to a college.",
      });
    }

    /*
     * Build authenticated user object.
     *
     * IMPORTANT:
     * departmentId is preserved here so downstream
     * controllers/services can use:
     *
     *     req.user.departmentId
     */

    req.user = {
      id: userId,

      email,

      role,

      departmentId,

      collegeId,

      /*
       * Optional JWT standard claims.
       * These are useful for diagnostics/logging.
       */

      iat:
        decoded.iat,

      exp:
        decoded.exp,

      jti:
        decoded.jti,
    };

    return next();
  } catch (error) {
    console.error(
      "Authentication error:",
      error.message
    );

    return res.status(401).json({
      success: false,
      message:
        error.message ||
        "Invalid or expired authentication token.",
    });
  }
}

/*
 |---------------------------------------------------------------------------
 | BACKWARD-COMPATIBILITY ALIAS
 |---------------------------------------------------------------------------
 |
 | Some route files may use:
 |
 |     authenticate
 |
 | while older files use:
 |
 |     authenticateToken
 |
 | Both now point to the same middleware.
 |
 |---------------------------------------------------------------------------
 */

const authenticate =
  authenticateToken;

/*
 |---------------------------------------------------------------------------
 | EXPORTS
 |---------------------------------------------------------------------------
 */

module.exports = {
  authenticateToken,
  authenticate,
};
