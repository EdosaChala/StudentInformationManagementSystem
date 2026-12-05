const bcrypt = require("bcryptjs");

const User = require("../models/User");
const FreshmanApplication = require("../models/FreshmanApplication");

const {
  generateToken,
} = require("./jwtService");
const { isValidGmailEmail } = require("../utils/emailValidation");

const SALT_ROUNDS = 10;

/* =========================================================
   HASH PASSWORD
========================================================= */

async function hashPassword(password) {
  if (
    password === undefined ||
    password === null ||
    String(password).length === 0
  ) {
    throw new Error(
      "Password is required."
    );
  }

  return bcrypt.hash(
    String(password),
    SALT_ROUNDS
  );
}

/* =========================================================
   COMPARE PASSWORD
========================================================= */

async function comparePassword(
  password,
  hashedPassword
) {
  if (
    password === undefined ||
    password === null ||
    !hashedPassword
  ) {
    return false;
  }

  return bcrypt.compare(
    String(password),
    String(hashedPassword)
  );
}

/* =========================================================
   NORMALIZE ROLE
========================================================= */

function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toUpperCase();
}

/* =========================================================
   NORMALIZE FRESHMAN STATUS
========================================================= */

function normalizeFreshmanStatus(
  status
) {
  const value = String(status || "")
    .trim()
    .toLowerCase();

  if (value === "pending") {
    return "PENDING";
  }

  if (value === "approved") {
    return "APPROVED";
  }

  if (value === "rejected") {
    return "REJECTED";
  }

  return null;
}

/* =========================================================
   GET FRESHMAN APPLICATION FOR USER
========================================================= */

/**
 * Returns the freshman admission application belonging
 * to a STUDENT user.
 *
 * This is used during login so a newly registered freshman
 * can sign in even while the account is inactive.
 */
async function getFreshmanLoginStatus(
  user
) {
  const role =
    normalizeRole(user?.role);

  if (
    role !== "STUDENT" ||
    !user?.id
  ) {
    return null;
  }

  const application =
    await FreshmanApplication.findOne({
      where: {
        userId: Number(user.id),
      },

      attributes: [
        "id",
        "applicationNumber",
        "status",
        "rejectionReason",
        "submittedAt",
        "reviewedAt",
        "reviewedBy",
      ],

      order: [
        [
          "createdAt",
          "DESC",
        ],
      ],
    });

  if (!application) {
    return null;
  }

  const status =
    normalizeFreshmanStatus(
      application.status
    );

  return {
    id: application.id,

    applicationNumber:
      application.applicationNumber ||
      null,

    status:

      status ||
      String(
        application.status || ""
      )
        .trim()
        .toUpperCase(),

    rejectionReason:
      application.rejectionReason ||
      null,

    submittedAt:
      application.submittedAt ||
      null,

    reviewedAt:
      application.reviewedAt ||
      null,

    reviewedBy:
      application.reviewedBy
        ? Number(
            application.reviewedBy
          )
        : null,
  };
}

/* =========================================================
   BUILD SAFE USER RESPONSE
========================================================= */

/**
 * Never expose the password hash.
 *
 * The frontend receives the information it needs
 * for role-based navigation, department-aware features,
 * and freshman admission status.
 */
function buildSafeUser(
  user,
  freshmanApplication = null
) {
  return {
    id: user.id,

    firstName:
      user.firstName,

    lastName:
      user.lastName,

    fullName:
      `${user.firstName || ""} ${
        user.lastName || ""
      }`.trim(),

    email:
      user.email,

    role:
      normalizeRole(user.role),

    departmentId:
      user.departmentId
        ? Number(user.departmentId)
        : null,

    collegeId:
      user.collegeId ? Number(user.collegeId) : null,

    isActive:
      user.isActive === true,

    /*
    |--------------------------------------------------------------------------
    | FRESHMAN ADMISSION STATUS
    |--------------------------------------------------------------------------
    |
    | Only present when the user has a freshman application.
    |
    */

    freshmanApplication:
      freshmanApplication
        ? {
            id:
              freshmanApplication.id,

            applicationNumber:
              freshmanApplication.applicationNumber,

            status:
              freshmanApplication.status,

            rejectionReason:
              freshmanApplication.rejectionReason,

            submittedAt:
              freshmanApplication.submittedAt,

            reviewedAt:
              freshmanApplication.reviewedAt,

            reviewedBy:
              freshmanApplication.reviewedBy,
          }
        : null,

    /*
    |--------------------------------------------------------------------------
    | Convenience status
    |--------------------------------------------------------------------------
    */

    admissionStatus:
      freshmanApplication
        ? freshmanApplication.status
        : null,
  };
}

/* =========================================================
   VALIDATE DEPARTMENT ASSIGNMENT
========================================================= */

/**
 * Faculty and Department Head accounts must have
 * a department assignment.
 */
function validateRoleDepartmentAssignment(
  user
) {
  const role =
    normalizeRole(user.role);

  const departmentRequiredRoles = [
    "LECTURE",
    "DEPARTMENT_HEAD",
  ];

  if (
    departmentRequiredRoles.includes(
      role
    ) &&
    !user.departmentId
  ) {
    throw new Error(
      `${role} account is not assigned to a department. Please contact the administrator.`
    );
  }
}

/* =========================================================
   DETERMINE WHETHER INACTIVE USER MAY LOGIN
========================================================= */

/**
 * Only a STUDENT with a freshman application is allowed
 * to log in while isActive === false.
 *
 * Normal inactive accounts are still blocked.
 */
function canInactiveStudentLogin(
  user,
  freshmanApplication
) {
  const role =
    normalizeRole(user?.role);

  if (role !== "STUDENT") {
    return false;
  }

  if (!freshmanApplication) {
    return false;
  }

  return [
    "PENDING",
    "APPROVED",
    "REJECTED",
  ].includes(
    freshmanApplication.status
  );
}

/* =========================================================
   LOGIN USER
========================================================= */

async function loginUser(
  email,
  password
) {
  const normalizedEmail =
    String(email || "")
      .trim()
      .toLowerCase();

  const cleanPassword =
    String(password ?? "");

  /* -------------------------------------------------------
     REQUIRED FIELDS
  ------------------------------------------------------- */

  if (
    !normalizedEmail ||
    !cleanPassword
  ) {
    throw new Error(
      "Email and password are required."
    );
  }

  if (!isValidGmailEmail(normalizedEmail)) {
    throw new Error(
      "Please provide a valid Gmail address ending in @gmail.com."
    );
  }

  /* -------------------------------------------------------
     FIND USER
  ------------------------------------------------------- */

  const user =
    await User.findOne({
      where: {
        email:
          normalizedEmail,
      },
    });

  /*
   * Keep the same generic message for
   * unknown email addresses.
   */
  if (!user) {
    throw new Error(
      "Invalid email or password."
    );
  }

  /* -------------------------------------------------------
     PASSWORD VERIFICATION
  ------------------------------------------------------- */

  const passwordIsValid =
    await comparePassword(
      cleanPassword,
      user.password
    );

  if (!passwordIsValid) {
    throw new Error(
      "Invalid email or password."
    );
  }

  /* -------------------------------------------------------
     FRESHMAN APPLICATION STATUS
  ------------------------------------------------------- */

  let freshmanApplication =
    null;

  /*
   * Active accounts do not depend on the freshman application table.
   * Query that table only for an inactive student, because it is needed
   * exclusively to decide whether the inactive-account exception applies.
   * This keeps ordinary student logins independent from an unrelated or
   * temporarily unavailable freshman-application query.
   */
  if (
    normalizeRole(user.role) ===
      "STUDENT" &&
    user.isActive !== true
  ) {
    freshmanApplication =
      await getFreshmanLoginStatus(
        user
      );
  }

  /* -------------------------------------------------------
     ACCOUNT STATUS
  ------------------------------------------------------- */

  if (user.isActive !== true) {
    const inactiveStudentAllowed =
      canInactiveStudentLogin(
        user,
        freshmanApplication
      );

    /*
     * Newly registered freshman:
     *
     * isActive = false
     * application = PENDING
     *
     * Login is allowed.
     */
    if (!inactiveStudentAllowed) {
      throw new Error(
        "User account is inactive."
      );
    }
  }

  /* -------------------------------------------------------
     ROLE / DEPARTMENT VALIDATION
  ------------------------------------------------------- */

  validateRoleDepartmentAssignment(
    user
  );

  /* -------------------------------------------------------
     JWT GENERATION
  ------------------------------------------------------- */

  const token =
    generateToken(user);

  /* -------------------------------------------------------
     SAFE USER
  ------------------------------------------------------- */

  const safeUser =
    buildSafeUser(
      user,
      freshmanApplication
    );

  /* -------------------------------------------------------
     LOGIN RESPONSE
  ------------------------------------------------------- */

  return {
    token,

    user:
      safeUser,

    role:
      safeUser.role,

    departmentId:
      safeUser.departmentId,

    isActive:
      safeUser.isActive,

    admissionStatus:
      safeUser.admissionStatus,

    freshmanApplication:
      safeUser.freshmanApplication,
  };
}

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
  hashPassword,
  comparePassword,
  loginUser,
};
