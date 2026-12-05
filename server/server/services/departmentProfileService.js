const Department = require("../models/Department");
const DepartmentSetting = require("../models/DepartmentSetting");
const Program = require("../models/Program");
const College = require("../models/College");
const AcademicTerm = require("../models/AcademicTerm");
const User = require("../models/User");
const Student = require("../models/Student");

const READ_ROLES = new Set([
  "ADMIN",
  "REGISTRAR",
  "DEPARTMENT_HEAD",
  "LECTURE",
  "STUDENT",
]);

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeRole(role) {
  return String(role || "").trim().toUpperCase();
}

async function getAuthenticatedUser(userId) {
  if (!userId) {
    throw createError("Authenticated user ID is missing.", 401);
  }

  const user = await User.findByPk(userId, {
    attributes: [
      "id",
      "firstName",
      "lastName",
      "email",
      "role",
      "departmentId",
      "isActive",
    ],
  });

  if (!user) {
    throw createError("Authenticated user was not found.", 401);
  }

  if (!user.isActive) {
    throw createError("Your account is inactive.", 403);
  }

  const role = normalizeRole(user.role);

  if (!READ_ROLES.has(role)) {
    throw createError(
      "You are not authorized to view department information.",
      403
    );
  }

  return user;
}

/**
 * Students do not normally have departmentId directly on Users.
 * Their department is derived through:
 *
 * Student -> Program -> Department
 */
async function getStudentDepartmentId(userId) {
  const student = await Student.findOne({
    where: {
      userId,
    },
    attributes: ["id", "studentId", "programId"],
  });

  if (!student) {
    throw createError(
      "No student profile is linked to your account.",
      404
    );
  }

  if (!student.programId) {
    throw createError(
      "Your student profile is not assigned to a program.",
      409
    );
  }

  const program = await Program.findByPk(student.programId, {
    attributes: ["id", "code", "name", "departmentId"],
  });

  if (!program) {
    throw createError(
      "Your assigned program could not be found.",
      404
    );
  }

  if (!program.departmentId) {
    throw createError(
      "Your program is not assigned to a department.",
      409
    );
  }

  return program.departmentId;
}

/**
 * Determine which department(s) the logged-in user may see.
 *
 * ADMIN / REGISTRAR:
 *     all departments
 *
 * DEPARTMENT_HEAD / LECTURE:
 *     only their department
 *
 * STUDENT:
 *     department derived from Student -> Program
 */
async function getAccessContext(user) {
  const role = normalizeRole(user.role);

  if (
    role === "ADMIN" ||
    role === "REGISTRAR"
  ) {
    return {
      role,
      allDepartments: true,
      departmentId: null,
    };
  }

  if (
    role === "DEPARTMENT_HEAD" ||
    role === "LECTURE"
  ) {
    if (!user.departmentId) {
      throw createError(
        "Your account is not assigned to a department.",
        409
      );
    }

    return {
      role,
      allDepartments: false,
      departmentId: user.departmentId,
    };
  }

  if (role === "STUDENT") {
    const departmentId = await getStudentDepartmentId(user.id);

    return {
      role,
      allDepartments: false,
      departmentId,
    };
  }

  throw createError(
    "You are not authorized to access department information.",
    403
  );
}

/**
 * Resolve a department ID while enforcing role-based access.
 */
async function resolveDepartmentId(user, requestedDepartmentId = null) {
  const access = await getAccessContext(user);

  if (access.allDepartments) {
    if (!requestedDepartmentId) {
      throw createError(
        "Department ID is required for system-level users.",
        400
      );
    }

    const departmentId = Number(requestedDepartmentId);

    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      throw createError(
        "Department ID must be a positive whole number.",
        400
      );
    }

    return departmentId;
  }

  if (requestedDepartmentId) {
    const requestedId = Number(requestedDepartmentId);

    if (
      !Number.isInteger(requestedId) ||
      requestedId <= 0
    ) {
      throw createError(
        "Invalid department ID.",
        400
      );
    }

    if (requestedId !== Number(access.departmentId)) {
      throw createError(
        "You are not allowed to view another department.",
        403
      );
    }
  }

  return Number(access.departmentId);
}

/**
 * List departments visible to the authenticated user.
 */
async function getDepartments(user) {
  const access = await getAccessContext(user);

  let departments;

  if (access.allDepartments) {
    departments = await Department.findAll({
      attributes: [
        "id",
        "code",
        "name",
        "headName",
        "status",
        "email",
        "phone",
      ],
      order: [
        ["name", "ASC"],
      ],
    });
  } else {
    departments = await Department.findAll({
      where: {
        id: access.departmentId,
      },
      attributes: [
        "id",
        "code",
        "name",
        "headName",
        "status",
        "email",
        "phone",
      ],
    });
  }

  return departments.map((department) => ({
    id: department.id,
    code: department.code,
    name: department.name,
    headName: department.headName || null,
    status: department.status,
    email: department.email || null,
    phone: department.phone || null,
  }));
}

/**
 * Get current academic term.
 *
 * Preference:
 * 1. isCurrent = true
 * 2. ACTIVE term
 * 3. most recent term
 */
async function getCurrentAcademicTerm() {
  let term = await AcademicTerm.findOne({
    where: {
      isCurrent: true,
    },
    order: [
      ["startDate", "DESC"],
    ],
  });

  if (!term) {
    term = await AcademicTerm.findOne({
      where: {
        termStatus: "ACTIVE",
      },
      order: [
        ["startDate", "DESC"],
      ],
    });
  }

  if (!term) {
    term = await AcademicTerm.findOne({
      order: [
        ["academicYear", "DESC"],
        ["startDate", "DESC"],
      ],
    });
  }

  return term;
}

/**
 * Build the complete Department Profile.
 */
async function getDepartmentProfile(user, requestedDepartmentId = null) {
  const departmentId = await resolveDepartmentId(
    user,
    requestedDepartmentId
  );

  const department = await Department.findByPk(
    departmentId,
    {
      attributes: [
        "id",
        "collegeId",
        "code",
        "name",
        "description",
        "headName",
        "officeLocation",
        "phone",
        "email",
        "status",
        "createdAt",
        "updatedAt",
      ],
    }
  );

  if (!department) {
    throw createError(
      "Department was not found.",
      404
    );
  }

  const college = department.collegeId
    ? await College.findByPk(
        department.collegeId,
        {
          attributes: [
            "id",
            "code",
            "name",
          ],
        }
      )
    : null;

  const programs = await Program.findAll({
    where: {
      departmentId,
    },
    attributes: [
      "id",
      "code",
      "name",
      "degreeLevel",
      "durationYears",
      "languageOfInstruction",
      "description",
      "accreditationStatus",
      "status",
    ],
    order: [
      ["name", "ASC"],
    ],
  });

  const currentTerm = await getCurrentAcademicTerm();

  let settings = await DepartmentSetting.findOne({
    where: {
      departmentId,
    },
  });

  /**
   * Existing departments may not have a settings row yet.
   * Return system defaults without making the page fail.
   */
  if (!settings) {
    settings = DepartmentSetting.build({
      departmentId,
      minimumPassingGrade: 2.0,
      gradingScale: "STANDARD_4_POINT",
      registrationPolicy: "TERM_CONTROLLED",
      remarks: null,
      updatedBy: null,
    });
  }

  let updatedByUser = null;

  if (settings.updatedBy) {
    const manager = await User.findByPk(
      settings.updatedBy,
      {
        attributes: [
          "id",
          "firstName",
          "lastName",
          "email",
          "role",
        ],
      }
    );

    if (manager) {
      updatedByUser = {
        id: manager.id,
        name: `${manager.firstName || ""} ${
          manager.lastName || ""
        }`.trim(),
        email: manager.email,
        role: manager.role,
      };
    }
  }

  const plainDepartment = department.toJSON();

  const plainPrograms = programs.map(
    (program) => program.toJSON()
  );

  const plainSettings = settings.toJSON();

  return {
    department: {
      id: plainDepartment.id,
      code: plainDepartment.code,
      name: plainDepartment.name,
      description: plainDepartment.description,
      headName: plainDepartment.headName || null,
      officeLocation:
        plainDepartment.officeLocation || null,
      phone: plainDepartment.phone || null,
      email: plainDepartment.email || null,
      status: plainDepartment.status,
      createdAt: plainDepartment.createdAt,
      updatedAt: plainDepartment.updatedAt,
    },

    college: college
      ? {
          id: college.id,
          code: college.code,
          name: college.name,
        }
      : null,

    programs: plainPrograms.map(
      (program) => ({
        id: program.id,
        code: program.code,
        name: program.name,
        degreeLevel: program.degreeLevel,
        durationYears: program.durationYears,
        languageOfInstruction:
          program.languageOfInstruction,
        description: program.description,
        accreditationStatus:
          program.accreditationStatus,
        status: program.status,
      })
    ),

    currentAcademicTerm: currentTerm
      ? {
          id: currentTerm.id,
          academicYear: currentTerm.academicYear,
          semester: currentTerm.semester,
          startDate: currentTerm.startDate,
          endDate: currentTerm.endDate,
          registrationStart:
            currentTerm.registrationStart,
          registrationEnd:
            currentTerm.registrationEnd,
          termStatus: currentTerm.termStatus,
          registrationStatus:
            currentTerm.registrationStatus,
          isCurrent: currentTerm.isCurrent,
          notes: currentTerm.notes || null,
        }
      : null,

    settings: {
      minimumPassingGrade: Number(
        plainSettings.minimumPassingGrade
      ),
      gradingScale: plainSettings.gradingScale,
      registrationPolicy:
        plainSettings.registrationPolicy,
      remarks: plainSettings.remarks || null,
      updatedAt: plainSettings.updatedAt || null,
      updatedBy: updatedByUser,
    },
  };
}

/**
 * Update department academic settings.
 *
 * IMPORTANT:
 * Only ADMIN and REGISTRAR should call this function.
 * The frontend Department Profile page remains view-only.
 */
async function updateDepartmentSettings(
  user,
  departmentId,
  payload
) {
  const role = normalizeRole(user.role);

  if (
    role !== "ADMIN" &&
    role !== "REGISTRAR"
  ) {
    throw createError(
      "Only an Administrator or Registrar can manage department settings.",
      403
    );
  }

  const parsedDepartmentId = Number(departmentId);

  if (
    !Number.isInteger(parsedDepartmentId) ||
    parsedDepartmentId <= 0
  ) {
    throw createError(
      "Invalid department ID.",
      400
    );
  }

  const department = await Department.findByPk(
    parsedDepartmentId
  );

  if (!department) {
    throw createError(
      "Department was not found.",
      404
    );
  }

  const updateData = {};

  if (payload.minimumPassingGrade !== undefined) {
    const value = Number(
      payload.minimumPassingGrade
    );

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value > 4
    ) {
      throw createError(
        "Minimum passing grade must be between 0.00 and 4.00.",
        400
      );
    }

    updateData.minimumPassingGrade =
      Number(value.toFixed(2));
  }

  if (payload.gradingScale !== undefined) {
    const allowed = [
      "STANDARD_4_POINT",
      "CUSTOM_4_POINT",
    ];

    if (!allowed.includes(payload.gradingScale)) {
      throw createError(
        "Invalid grading scale.",
        400
      );
    }

    updateData.gradingScale =
      payload.gradingScale;
  }

  if (payload.registrationPolicy !== undefined) {
    const allowed = [
      "TERM_CONTROLLED",
      "OPEN",
      "CLOSED",
    ];

    if (
      !allowed.includes(
        payload.registrationPolicy
      )
    ) {
      throw createError(
        "Invalid registration policy.",
        400
      );
    }

    updateData.registrationPolicy =
      payload.registrationPolicy;
  }

  if (payload.remarks !== undefined) {
    if (
      payload.remarks !== null &&
      typeof payload.remarks !== "string"
    ) {
      throw createError(
        "Remarks must be text.",
        400
      );
    }

    if (
      typeof payload.remarks === "string" &&
      payload.remarks.length > 2000
    ) {
      throw createError(
        "Remarks cannot exceed 2000 characters.",
        400
      );
    }

    updateData.remarks =
      payload.remarks || null;
  }

  if (Object.keys(updateData).length === 0) {
    throw createError(
      "No valid settings were provided.",
      400
    );
  }

  let settings = await DepartmentSetting.findOne({
    where: {
      departmentId: parsedDepartmentId,
    },
  });

  if (!settings) {
    settings =
      await DepartmentSetting.create({
        departmentId: parsedDepartmentId,
        minimumPassingGrade: 2.0,
        gradingScale: "STANDARD_4_POINT",
        registrationPolicy: "TERM_CONTROLLED",
        remarks: null,
      });
  }

  Object.assign(
    settings,
    updateData
  );

  settings.updatedBy = user.id;

  await settings.save();

  return getDepartmentProfile(
    user,
    parsedDepartmentId
  );
}

module.exports = {
  getDepartments,
  getDepartmentProfile,
  updateDepartmentSettings,
};