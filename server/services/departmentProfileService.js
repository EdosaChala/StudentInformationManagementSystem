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
  "COLLEAGUE_DEAN",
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
  return String(role || "")
    .trim()
    .toUpperCase();
}

async function getAuthenticatedUser(userId) {
  if (!userId) {
    throw createError(
      "Authenticated user ID is missing.",
      401
    );
  }

  const user = await User.findByPk(userId, {
    attributes: [
      "id",
      "firstName",
      "lastName",
      "email",
      "role",
      "departmentId",
      "collegeId",
      "isActive",
    ],
  });

  if (!user) {
    throw createError(
      "Authenticated user was not found.",
      401
    );
  }

  if (!user.isActive) {
    throw createError(
      "Your account is inactive.",
      403
    );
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
 * Resolve a student's department through:
 *
 * Student -> Program -> Department
 */
async function getStudentDepartmentId(userId) {
  const student = await Student.findOne({
    where: {
      userId,
    },
    attributes: [
      "id",
      "studentId",
      "programId",
    ],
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

  const program = await Program.findByPk(
    student.programId,
    {
      attributes: [
        "id",
        "code",
        "name",
        "departmentId",
      ],
    }
  );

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
 * Determine the departments available
 * to the authenticated user.
 */
async function getAccessContext(user) {
  const role = normalizeRole(user.role);

  // University-wide access remains limited to central Admin/Registrar roles.
  if (role === "ADMIN" || role === "REGISTRAR") {
    return { role, allDepartments: true, departmentId: null, collegeId: null };
  }

  // College users are limited to departments in their assigned college.
  if (role === "COLLEAGUE_DEAN") {
    const collegeId = Number(user.collegeId);
    if (!Number.isInteger(collegeId) || collegeId <= 0) {
      throw createError("Your COLLEAGUE DEAN account is not assigned to a college.", 409);
    }
    return { role, allDepartments: false, departmentId: null, collegeId };
  }

  // Department Heads and Faculty are restricted to their own department.
  if (role === "DEPARTMENT_HEAD" || role === "LECTURE") {
    if (!user.departmentId) {
      throw createError("Your account is not assigned to a department.", 409);
    }
    return {
      role,
      allDepartments: false,
      departmentId: Number(user.departmentId),
      collegeId: null,
    };
  }

  // Student department comes from Student -> Program -> Department.
  if (role === "STUDENT") {
    const departmentId = await getStudentDepartmentId(user.id);
    return {
      role,
      allDepartments: false,
      departmentId: Number(departmentId),
      collegeId: null,
    };
  }

  throw createError("You are not authorized to access department information.", 403);
}

/**
 * Resolve a requested department while
 * enforcing department-level authorization.
 */
async function resolveDepartmentId(
  user,
  requestedDepartmentId = null
) {
  const access =
    await getAccessContext(user);

  if (access.collegeId) {
    if (requestedDepartmentId === null || requestedDepartmentId === undefined || requestedDepartmentId === "") {
      throw createError("Choose a department in your college.", 400);
    }
    const requestedId = Number(requestedDepartmentId);
    if (!Number.isInteger(requestedId) || requestedId <= 0) {
      throw createError("Invalid department ID.", 400);
    }
    const department = await Department.findOne({
      where: { id: requestedId, collegeId: access.collegeId },
      attributes: ["id"],
    });
    if (!department) {
      throw createError("You are not allowed to view a department outside your college.", 403);
    }
    return requestedId;
  }

  /**
   * ADMIN and REGISTRAR
   */
  if (access.allDepartments) {
    if (
      requestedDepartmentId === null ||
      requestedDepartmentId === undefined ||
      requestedDepartmentId === ""
    ) {
      throw createError(
        "Department ID is required.",
        400
      );
    }

    const departmentId = Number(
      requestedDepartmentId
    );

    if (
      !Number.isInteger(departmentId) ||
      departmentId <= 0
    ) {
      throw createError(
        "Department ID must be a positive whole number.",
        400
      );
    }

    return departmentId;
  }

  /**
   * Department Head, Faculty and Student.
   */
  if (
    requestedDepartmentId !== null &&
    requestedDepartmentId !== undefined &&
    requestedDepartmentId !== ""
  ) {
    const requestedId = Number(
      requestedDepartmentId
    );

    if (
      !Number.isInteger(requestedId) ||
      requestedId <= 0
    ) {
      throw createError(
        "Invalid department ID.",
        400
      );
    }

    if (
      requestedId !==
      Number(access.departmentId)
    ) {
      throw createError(
        "You are not allowed to view another department.",
        403
      );
    }
  }

  return Number(
    access.departmentId
  );
}

/**
 * List departments visible to the current user.
 */
async function getDepartments(user) {
  const access =
    await getAccessContext(user);

  let departments;

  if (access.allDepartments) {
    departments =
      await Department.findAll({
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
    departments =
      await Department.findAll({
        where: access.collegeId
          ? { collegeId: access.collegeId }
          : { id: access.departmentId },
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

  return departments.map(
    (department) => {
      const data =
        department.toJSON();

      return {
        id: data.id,
        code: data.code,
        name: data.name,
        headName:
          data.headName || null,
        status: data.status,
        email:
          data.email || null,
        phone:
          data.phone || null,
      };
    }
  );
}

/**
 * Find the current academic term.
 *
 * Priority:
 * 1. isCurrent = true
 * 2. ACTIVE term
 * 3. most recent term
 */
async function getCurrentAcademicTerm() {
  let term =
    await AcademicTerm.findOne({
      where: {
        isCurrent: true,
      },
      order: [
        ["startDate", "DESC"],
      ],
    });

  if (!term) {
    term =
      await AcademicTerm.findOne({
        where: {
          termStatus: "ACTIVE",
        },
        order: [
          ["startDate", "DESC"],
        ],
      });
  }

  if (!term) {
    term =
      await AcademicTerm.findOne({
        order: [
          ["academicYear", "DESC"],
          ["startDate", "DESC"],
        ],
      });
  }

  return term;
}

/**
 * Get complete department profile.
 */
async function getDepartmentProfile(
  user,
  requestedDepartmentId = null
) {
  if (!user) {
    throw createError(
      "Authenticated user could not be loaded.",
      401
    );
  }

  const departmentId =
    await resolveDepartmentId(
      user,
      requestedDepartmentId
    );

  const department =
    await Department.findByPk(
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

  /**
   * College
   */
  let college = null;

  if (department.collegeId) {
    college =
      await College.findByPk(
        department.collegeId,
        {
          attributes: [
            "id",
            "code",
            "name",
          ],
        }
      );
  }

  /**
   * Programs assigned to department.
   */
  const programs =
    await Program.findAll({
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

  /**
   * Current term.
   */
  const currentTerm =
    await getCurrentAcademicTerm();

  /**
   * Department settings.
   */
  let settings =
    await DepartmentSetting.findOne({
      where: {
        departmentId,
      },
    });

  /**
   * Existing departments may not yet have
   * a DepartmentSetting record.
   *
   * Use safe defaults for display.
   */
  if (!settings) {
    settings =
      DepartmentSetting.build({
        departmentId,
        minimumPassingGrade: 2.0,
        gradingScale:
          "STANDARD_4_POINT",
        registrationPolicy:
          "TERM_CONTROLLED",
        remarks: null,
        updatedBy: null,
      });
  }

  /**
   * Identify the administrator/registrar
   * who last changed the settings.
   */
  let updatedByUser = null;

  if (settings.updatedBy) {
    const manager =
      await User.findByPk(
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

        name:
          `${manager.firstName || ""} ${
            manager.lastName || ""
          }`.trim(),

        email: manager.email,

        role: manager.role,
      };
    }
  }

  const departmentData =
    department.toJSON();

  const programsData =
    programs.map(
      (program) =>
        program.toJSON()
    );

  const settingsData =
    settings.toJSON();

  return {
    department: {
      id: departmentData.id,
      code: departmentData.code,
      name: departmentData.name,

      description:
        departmentData.description,

      headName:
        departmentData.headName ||
        null,

      officeLocation:
        departmentData.officeLocation ||
        null,

      phone:
        departmentData.phone ||
        null,

      email:
        departmentData.email ||
        null,

      status:
        departmentData.status,

      createdAt:
        departmentData.createdAt,

      updatedAt:
        departmentData.updatedAt,
    },

    college: college
      ? {
          id: college.id,
          code: college.code,
          name: college.name,
        }
      : null,

    programs:
      programsData.map(
        (program) => ({
          id: program.id,
          code: program.code,
          name: program.name,

          degreeLevel:
            program.degreeLevel,

          durationYears:
            program.durationYears,

          languageOfInstruction:
            program.languageOfInstruction,

          description:
            program.description,

          accreditationStatus:
            program.accreditationStatus,

          status:
            program.status,
        })
      ),

    currentAcademicTerm:
      currentTerm
        ? {
            id: currentTerm.id,

            academicYear:
              currentTerm.academicYear,

            semester:
              currentTerm.semester,

            startDate:
              currentTerm.startDate,

            endDate:
              currentTerm.endDate,

            registrationStart:
              currentTerm.registrationStart,

            registrationEnd:
              currentTerm.registrationEnd,

            termStatus:
              currentTerm.termStatus,

            registrationStatus:
              currentTerm.registrationStatus,

            isCurrent:
              currentTerm.isCurrent,

            notes:
              currentTerm.notes ||
              null,
          }
        : null,

    settings: {
      minimumPassingGrade:
        Number(
          settingsData.minimumPassingGrade
        ),

      gradingScale:
        settingsData.gradingScale,

      registrationPolicy:
        settingsData.registrationPolicy,

      remarks:
        settingsData.remarks ||
        null,

      updatedAt:
        settingsData.updatedAt ||
        null,

      updatedBy:
        updatedByUser,
    },
  };
}

/**
 * Update Department Settings.
 *
 * Only ADMIN and REGISTRAR are allowed.
 */
async function updateDepartmentSettings(
  user,
  departmentId,
  payload
) {
  if (!user) {
    throw createError(
      "Authenticated user could not be loaded.",
      401
    );
  }

  const role =
    normalizeRole(user.role);

  if (
    role !== "ADMIN" &&
    role !== "REGISTRAR"
  ) {
    throw createError(
      "Only an Administrator or Registrar can manage department settings.",
      403
    );
  }

  const parsedDepartmentId =
    Number(departmentId);

  if (
    !Number.isInteger(
      parsedDepartmentId
    ) ||
    parsedDepartmentId <= 0
  ) {
    throw createError(
      "Invalid department ID.",
      400
    );
  }

  const department =
    await Department.findByPk(
      parsedDepartmentId
    );

  if (!department) {
    throw createError(
      "Department was not found.",
      404
    );
  }

  const updateData = {};

  /**
   * Minimum passing grade
   */
  if (
    payload.minimumPassingGrade !==
    undefined
  ) {
    const value =
      Number(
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
      Number(
        value.toFixed(2)
      );
  }

  /**
   * Grading scale
   */
  if (
    payload.gradingScale !==
    undefined
  ) {
    const allowed = [
      "STANDARD_4_POINT",
      "CUSTOM_4_POINT",
    ];

    if (
      !allowed.includes(
        payload.gradingScale
      )
    ) {
      throw createError(
        "Invalid grading scale.",
        400
      );
    }

    updateData.gradingScale =
      payload.gradingScale;
  }

  /**
   * Registration policy
   */
  if (
    payload.registrationPolicy !==
    undefined
  ) {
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

  /**
   * Remarks
   */
  if (
    payload.remarks !==
    undefined
  ) {
    if (
      payload.remarks !== null &&
      typeof payload.remarks !==
        "string"
    ) {
      throw createError(
        "Remarks must be text.",
        400
      );
    }

    if (
      typeof payload.remarks ===
        "string" &&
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

  if (
    Object.keys(updateData)
      .length === 0
  ) {
    throw createError(
      "No valid settings were provided.",
      400
    );
  }

  let settings =
    await DepartmentSetting.findOne({
      where: {
        departmentId:
          parsedDepartmentId,
      },
    });

  if (!settings) {
    settings =
      await DepartmentSetting.create({
        departmentId:
          parsedDepartmentId,

        minimumPassingGrade:
          2.0,

        gradingScale:
          "STANDARD_4_POINT",

        registrationPolicy:
          "TERM_CONTROLLED",

        remarks: null,
      });
  }

  Object.assign(
    settings,
    updateData
  );

  settings.updatedBy =
    user.id;

  await settings.save();

  return getDepartmentProfile(
    user,
    parsedDepartmentId
  );
}

module.exports = {
  getAuthenticatedUser,
  getDepartments,
  getDepartmentProfile,
  updateDepartmentSettings,
};