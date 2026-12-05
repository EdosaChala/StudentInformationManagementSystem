const jwt = require("jsonwebtoken");

/*
|---------------------------------------------------------------------------
| JWT CONFIGURATION
|---------------------------------------------------------------------------
*/

const JWT_SECRET =
  process.env.JWT_SECRET ||
  "SIMS_DEVELOPMENT_SECRET_CHANGE_THIS";

const JWT_EXPIRES_IN =
  process.env.JWT_EXPIRES_IN ||
  "8h";

/*
|---------------------------------------------------------------------------
| SUPPORTED ROLES
|---------------------------------------------------------------------------
*/

const ALLOWED_ROLES = [
  "ADMIN",
  "REGISTRAR",
  "DEPARTMENT_HEAD",
  "LECTURE",
  "STUDENT",
  "COLLEAGUE_DEAN",
];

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
|
| Department-aware roles:
|
|   DEPARTMENT_HEAD
|   LECTURE
|
| must have a valid department assignment.
|
| Other university-wide roles may have null departmentId.
|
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
| GENERATE JWT
|---------------------------------------------------------------------------
*/

function generateToken(user) {
  if (!user) {
    throw new Error(
      "Valid user information is required to generate a token."
    );
  }

  const userId =
    Number(user.id);

  const email =
    String(user.email || "")
      .trim()
      .toLowerCase();

  const role =
    normalizeRole(user.role);

  const departmentId =
    normalizeDepartmentId(
      user.departmentId
    );

  const collegeId = normalizeCollegeId(user.collegeId);

  /*
   * Validate user ID.
   */

  if (!Number.isInteger(userId)) {
    throw new Error(
      "Valid user ID is required to generate a token."
    );
  }

  /*
   * Validate email.
   */

  if (!email) {
    throw new Error(
      "Valid user email is required to generate a token."
    );
  }

  /*
   * Validate role.
   */

  if (!ALLOWED_ROLES.includes(role)) {
    throw new Error(
      "Valid user role is required to generate a token."
    );
  }

  /*
   * Faculty and Department Head must have
   * a department assignment.
   */

  const departmentRequiredRoles = [
    "DEPARTMENT_HEAD",
    "LECTURE",
  ];

  if (
    departmentRequiredRoles.includes(role) &&
    !departmentId
  ) {
    throw new Error(
      `${role} user must be assigned to a department before authentication.`
    );
  }

  if (role === "COLLEAGUE_DEAN" && !collegeId) {
    throw new Error("College user must be assigned to a college before authentication.");
  }

  /*
   * JWT payload.
   *
   * Keep this payload small.
   * Never put password/password hash
   * or other sensitive information here.
   */

  const payload = {
    id: userId,
    email,
    role,
    departmentId,
    collegeId,
  };

  return jwt.sign(
    payload,
    JWT_SECRET,
    {
      expiresIn:
        JWT_EXPIRES_IN,
    }
  );
}

/*
|---------------------------------------------------------------------------
| VERIFY JWT
|---------------------------------------------------------------------------
*/

function verifyToken(token) {
  if (
    !token ||
    typeof token !== "string"
  ) {
    throw new Error(
      "Authentication token is required."
    );
  }

  const decoded =
    jwt.verify(
      token,
      JWT_SECRET
    );

  /*
   * Validate the decoded payload.
   * This prevents malformed tokens from being
   * treated as authenticated users.
   */

  if (
    !decoded ||
    !Number.isInteger(
      Number(decoded.id)
    )
  ) {
    throw new Error(
      "Invalid authentication token."
    );
  }

  const normalizedRole =
    normalizeRole(
      decoded.role
    );

  if (
    !ALLOWED_ROLES.includes(
      normalizedRole
    )
  ) {
    throw new Error(
      "Invalid user role in authentication token."
    );
  }

  const normalizedDepartmentId =
    normalizeDepartmentId(
      decoded.departmentId
    );

  const normalizedCollegeId = normalizeCollegeId(decoded.collegeId);

  /*
   * Faculty and Department Head must
   * carry a department in the token.
   */

  const departmentRequiredRoles = [
    "DEPARTMENT_HEAD",
    "LECTURE",
  ];

  if (
    departmentRequiredRoles.includes(
      normalizedRole
    ) &&
    !normalizedDepartmentId
  ) {
    throw new Error(
      `${normalizedRole} authentication token has no department assignment.`
    );
  }

  if (normalizedRole === "COLLEAGUE_DEAN" && !normalizedCollegeId) {
    throw new Error("College authentication token has no college assignment.");
  }

  /*
   * Return a normalized payload.
   */

  return {
    id:
      Number(decoded.id),

    email:
      String(decoded.email || "")
        .trim()
        .toLowerCase(),

    role:
      normalizedRole,

    departmentId:
      normalizedDepartmentId,

    collegeId:
      normalizedCollegeId,

    /*
     * Preserve standard JWT claims.
     */

    iat:
      decoded.iat,

    exp:
      decoded.exp,

    /*
     * Preserve JWT ID when present.
     */

    jti:
      decoded.jti,
  };
}

/*
|---------------------------------------------------------------------------
| EXPORTS
|---------------------------------------------------------------------------
*/

module.exports = {
  generateToken,
  verifyToken,
  ALLOWED_ROLES,
};
