const { Op } = require("sequelize");

const Course = require("../models/Course");
const User = require("../models/User");
const Student = require("../models/Student");
const Program = require("../models/Program");
const Department = require("../models/Department");
const CoursePrerequisite = require("../models/CoursePrerequisite");

/* =========================================================
   ROLE CONSTANTS
========================================================= */

const ROLES = {
  ADMIN: "ADMIN",
  REGISTRAR: "REGISTRAR",
  DEPARTMENT_HEAD: "DEPARTMENT_HEAD",
  LECTURE: "LECTURE",
  STUDENT: "STUDENT",
};

/* =========================================================
   BASIC HELPERS
========================================================= */

function getAuthenticatedUserId(req) {
  return req.user?.id ?? req.user?.userId ?? null;
}

async function getAuthenticatedUser(req) {
  const userId = getAuthenticatedUserId(req);

  if (!userId) {
    return null;
  }

  return User.findByPk(userId, {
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
}

function normalizeText(value) {
  if (value === undefined || value === null) {
    return null;
  }

  const text = String(value).trim();

  return text.length > 0 ? text : null;
}

function normalizeCode(value) {
  return String(value || "")
    .trim()
    .toUpperCase();
}

function parsePositiveInteger(value, fieldName) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  const parsed = Number(value);

  if (
    !Number.isInteger(parsed) ||
    parsed <= 0
  ) {
    throw new Error(
      `${fieldName} must be a positive integer.`
    );
  }

  return parsed;
}

function parseNonNegativeNumber(value, fieldName) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(
      `${fieldName} must be a non-negative number.`
    );
  }

  return parsed;
}

function parseCreditHours(value) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(
      "Credit hours must be greater than zero."
    );
  }

  return parsed;
}

function parseMaxEnrollment(value) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return 50;
  }

  const parsed = Number(value);

  if (
    !Number.isInteger(parsed) ||
    parsed <= 0
  ) {
    throw new Error(
      "Maximum enrollment must be a positive integer."
    );
  }

  return parsed;
}

function isAdministrativeRole(role) {
  return (
    role === ROLES.ADMIN ||
    role === ROLES.REGISTRAR
  );
}

function canManageAllDepartments(role) {
  return (
    role === ROLES.ADMIN ||
    role === ROLES.REGISTRAR
  );
}

function canManageOwnDepartment(role) {
  return role === ROLES.DEPARTMENT_HEAD;
}

/* =========================================================
   TRANSACTION ROLLBACK HELPER
========================================================= */

async function rollbackSafely(transaction) {
  if (
    transaction &&
    !transaction.finished
  ) {
    await transaction.rollback();
  }
}

/* =========================================================
   DEPARTMENT VALIDATION
========================================================= */

async function validateDepartment(
  departmentId,
  transaction
) {
  const normalizedDepartmentId =
    parsePositiveInteger(
      departmentId,
      "Department ID"
    );

  if (!normalizedDepartmentId) {
    throw new Error(
      "Department ID is required."
    );
  }

  const department =
    await Department.findByPk(
      normalizedDepartmentId,
      {
        attributes: [
          "id",
          "code",
          "name",
          "status",
        ],
        transaction,
      }
    );

  if (!department) {
    throw new Error(
      "Selected department does not exist."
    );
  }

  if (
    department.status &&
    department.status !== "ACTIVE"
  ) {
    throw new Error(
      "The selected department is inactive."
    );
  }

  return department;
}

/* =========================================================
   LECTURE VALIDATION
========================================================= */

async function validateFaculty(
  facultyId,
  departmentId,
  transaction
) {
  if (
    facultyId === undefined ||
    facultyId === null ||
    facultyId === ""
  ) {
    return null;
  }

  const normalizedFacultyId =
    parsePositiveInteger(
      facultyId,
      "Faculty ID"
    );

  const faculty =
    await User.findByPk(
      normalizedFacultyId,
      {
        attributes: [
          "id",
          "firstName",
          "lastName",
          "email",
          "role",
          "departmentId",
          "isActive",
        ],
        transaction,
      }
    );

  if (!faculty) {
    throw new Error(
      "Selected faculty member does not exist."
    );
  }

  if (faculty.role !== ROLES.LECTURE) {
    throw new Error(
      "Selected user is not a faculty member."
    );
  }

  if (!faculty.isActive) {
    throw new Error(
      "Selected faculty member is inactive."
    );
  }

  if (
    departmentId &&
    Number(faculty.departmentId) !==
      Number(departmentId)
  ) {
    throw new Error(
      "The selected faculty member does not belong to the selected department."
    );
  }

  return normalizedFacultyId;
}

/* =========================================================
   DEPARTMENT ACCESS
========================================================= */

/*
  Department Head:
    Can create/update only courses in his/her own department.

  Admin / Registrar:
    Can manage courses in any department.

  Faculty:
    Course management is intentionally read-only.
    Faculty manages grades, not course master data.
*/

function assertCourseManagementAccess(user) {
  if (!user) {
    throw new Error(
      "Authenticated user not found."
    );
  }

  if (!user.isActive) {
    throw new Error(
      "Your account is inactive."
    );
  }

  if (
    !isAdministrativeRole(user.role) &&
    !canManageOwnDepartment(user.role)
  ) {
    throw new Error(
      "You are not authorized to manage courses."
    );
  }

  if (
    user.role === ROLES.DEPARTMENT_HEAD &&
    !user.departmentId
  ) {
    throw new Error(
      "Your account is not assigned to a department."
    );
  }
}

function assertOwnDepartment(
  user,
  departmentId
) {
  if (
    user.role !== ROLES.DEPARTMENT_HEAD
  ) {
    return;
  }

  if (
    Number(user.departmentId) !==
    Number(departmentId)
  ) {
    throw new Error(
      "You can manage courses only in your own department."
    );
  }
}

/* =========================================================
   GET EFFECTIVE DEPARTMENT
========================================================= */

/*
  This is the main fix.

  Department Head:
    Always uses the department assigned to
    the authenticated account.

  Admin / Registrar:
    Uses the department selected by the frontend.
*/

function getEffectiveDepartmentId(
  user,
  requestedDepartmentId
) {
  if (
    user.role === ROLES.DEPARTMENT_HEAD
  ) {
    if (!user.departmentId) {
      throw new Error(
        "Your account is not assigned to a department."
      );
    }

    return parsePositiveInteger(
      user.departmentId,
      "Department ID"
    );
  }

  if (
    requestedDepartmentId === undefined ||
    requestedDepartmentId === null ||
    requestedDepartmentId === ""
  ) {
    throw new Error(
      "Department ID is required. Courses must be linked to a department."
    );
  }

  return parsePositiveInteger(
    requestedDepartmentId,
    "Department ID"
  );
}

/* =========================================================
   COURSE ACCESS WHERE
========================================================= */

function buildCourseAccessWhere(user) {
  const where = {};

  if (
    user?.role === ROLES.DEPARTMENT_HEAD ||
    user?.role === ROLES.LECTURE
  ) {
    if (!user.departmentId) {
      throw new Error(
        "Your account is not assigned to a department."
      );
    }

    where.departmentId =
      Number(user.departmentId);
  }

  return where;
}

async function applyStudentDepartmentScope(where, user) {
  if (user?.role !== ROLES.STUDENT) return;

  const student = await Student.findOne({
    where: { userId: user.id },
    attributes: ["id", "programId"],
  });

  let departmentId = null;
  if (student?.programId) {
    const program = await Program.findByPk(student.programId, {
      attributes: ["departmentId"],
    });
    departmentId = program?.departmentId || null;
  }

  // The program is authoritative; account department is a fallback for
  // students who have not yet been placed in an academic program.
  departmentId = departmentId || user.departmentId;
  where.departmentId = Number.isInteger(Number(departmentId)) && Number(departmentId) > 0
    ? Number(departmentId)
    : -1;
}

/* =========================================================
   SEARCH / FILTER WHERE
========================================================= */

function applyCourseFilters(
  where,
  query,
  user
) {
  const {
    search,
    departmentId,
    semester,
    academicYear,
    status,
    category,
    facultyId,
  } = query;

  if (search) {
    const searchValue =
      `%${String(search).trim()}%`;

    where[Op.or] = [
      {
        courseCode: {
          [Op.iLike]: searchValue,
        },
      },
      {
        courseName: {
          [Op.iLike]: searchValue,
        },
      },
      {
        department: {
          [Op.iLike]: searchValue,
        },
      },
    ];
  }

  /*
    IMPORTANT:
    Department Head and Faculty must never be
    allowed to override their department through
    a query parameter.
  */

  if (
    user?.role === ROLES.DEPARTMENT_HEAD ||
    user?.role === ROLES.LECTURE
  ) {
    where.departmentId =
      Number(user.departmentId);
  } else if (
    departmentId !== undefined &&
    departmentId !== ""
  ) {
    where.departmentId =
      Number(departmentId);
  }

  if (
    semester !== undefined &&
    semester !== ""
  ) {
    where.semester =
      String(semester).trim();
  }

  if (
    academicYear !== undefined &&
    academicYear !== ""
  ) {
    where.academicYear =
      String(academicYear).trim();
  }

  if (
    status !== undefined &&
    status !== ""
  ) {
    where.status =
      String(status).trim().toUpperCase();
  }

  if (
    category !== undefined &&
    category !== ""
  ) {
    where.category =
      String(category).trim().toUpperCase();
  }

  if (
    facultyId !== undefined &&
    facultyId !== ""
  ) {
    where.facultyId =
      Number(facultyId);
  }

  return where;
}

/* =========================================================
   PAGINATION
========================================================= */

function getPagination(query) {
  const rawPage =
    Number(query.page);

  const rawLimit =
    Number(query.limit);

  const page =
    Number.isInteger(rawPage) &&
    rawPage > 0
      ? rawPage
      : 1;

  const limit =
    Number.isInteger(rawLimit) &&
    rawLimit > 0
      ? Math.min(rawLimit, 100)
      : 50;

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

/* =========================================================
   COURSE INCLUDE
========================================================= */

/* =========================================================
   COURSE INCLUDE
========================================================= */

function courseInclude() {
  return [
    {
      model: User,
      as: "faculty",
      attributes: [
        "id",
        "firstName",
        "middleName",
        "lastName",
        "email",
        "staffId",
        "academicRank",
        "departmentId",
        "role",
        "isActive",
      ],
      required: false,
    },

    {
      model: Course,
      as: "prerequisites",
      attributes: [
        "id",
        "courseCode",
        "courseName",
        "creditHours",
        "credits",
        "departmentId",
        "department",
        "semester",
        "academicYear",
        "category",
        "option",
        "remark",
      ],
      through: {
        attributes: [],
      },
      required: false,
    },
  ];
}

/* =========================================================
   NORMALIZE PREREQUISITE IDS
========================================================= */

function normalizePrerequisiteIds(
  value
) {
  if (!Array.isArray(value)) {
    return [];
  }

  return [
    ...new Set(
      value
        .map((id) => Number(id))
        .filter(
          (id) =>
            Number.isInteger(id) &&
            id > 0
        )
    ),
  ];
}

/* =========================================================
   VALIDATE PREREQUISITES
========================================================= */

async function validatePrerequisites(
  courseId,
  prerequisiteIds,
  departmentId,
  transaction
) {
  const ids =
    normalizePrerequisiteIds(
      prerequisiteIds
    );

  if (ids.length === 0) {
    return [];
  }

  /* Prevent self reference */

  if (
    courseId &&
    ids.includes(Number(courseId))
  ) {
    throw new Error(
      "A course cannot be its own prerequisite."
    );
  }

  /* Verify existence */

  const courses =
    await Course.findAll({
      where: {
        id: {
          [Op.in]: ids,
        },
      },

      attributes: [
        "id",
        "courseCode",
        "courseName",
        "departmentId",
        "status",
      ],

      transaction,
    });

  if (
    courses.length !== ids.length
  ) {
    throw new Error(
      "One or more prerequisite courses do not exist."
    );
  }

  /* Active prerequisite courses only */

  const inactiveCourse =
    courses.find(
      (course) =>
        course.status &&
        course.status !== "ACTIVE"
    );

  if (inactiveCourse) {
    throw new Error(
      `Prerequisite course ${inactiveCourse.courseCode} is inactive.`
    );
  }

  /* Department consistency */

  if (departmentId) {
    const wrongDepartment =
      courses.find(
        (course) =>
          course.departmentId &&
          Number(course.departmentId) !==
            Number(departmentId)
      );

    if (wrongDepartment) {
      throw new Error(
        `Prerequisite course ${wrongDepartment.courseCode} belongs to another department.`
      );
    }
  }

  return ids;
}

/* =========================================================
   SAVE PREREQUISITES
========================================================= */

async function savePrerequisites(
  courseId,
  prerequisiteIds,
  departmentId,
  transaction
) {
  const normalizedIds =
    await validatePrerequisites(
      courseId,
      prerequisiteIds,
      departmentId,
      transaction
    );

  await CoursePrerequisite.destroy({
    where: {
      courseId,
    },
    transaction,
  });

  if (normalizedIds.length === 0) {
    return;
  }

  await CoursePrerequisite.bulkCreate(
    normalizedIds.map(
      (prerequisiteCourseId) => ({
        courseId,
        prerequisiteCourseId,
      })
    ),
    {
      transaction,
      ignoreDuplicates: true,
    }
  );
}

/* =========================================================
   GET ALL COURSES
========================================================= */

async function getCourses(req, res) {
  try {
    const user =
      await getAuthenticatedUser(req);

    if (!user) {
      return res.status(401).json({
        message:
          "Authenticated user not found.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message:
          "Your account is inactive.",
      });
    }

    const where =
      buildCourseAccessWhere(user);

    applyCourseFilters(
      where,
      req.query,
      user
    );

    await applyStudentDepartmentScope(where, user);

    const {
      page,
      limit,
      offset,
    } = getPagination(req.query);

    const {
      count,
      rows: courses,
    } = await Course.findAndCountAll({
      where,

      include:
        courseInclude(),

      distinct: true,

      order: [
        ["courseCode", "ASC"],
      ],

      limit,
      offset,
    });

    return res.status(200).json({
      courses,

      pagination: {
        page,
        limit,
        totalItems: count,
        totalPages:
          Math.ceil(count / limit),
      },
    });
  } catch (error) {
    console.error(
      "getCourses error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to load courses.",
    });
  }
}

/* =========================================================
   GET COURSE BY ID
========================================================= */

async function getCourseById(
  req,
  res
) {
  try {
    const user =
      await getAuthenticatedUser(req);

    if (!user) {
      return res.status(401).json({
        message:
          "Authenticated user not found.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message:
          "Your account is inactive.",
      });
    }

    const where =
      buildCourseAccessWhere(user);

    where.id =
      parsePositiveInteger(
        req.params.id,
        "Course ID"
      );

    await applyStudentDepartmentScope(where, user);

    const course =
      await Course.findOne({
        where,

        include:
          courseInclude(),
      });

    if (!course) {
      return res.status(404).json({
        message:
          "Course not found or you do not have access to it.",
      });
    }

    return res.status(200).json({
      course,
    });
  } catch (error) {
    console.error(
      "getCourseById error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to load course.",
    });
  }
}

/* =========================================================
   CREATE COURSE
========================================================= */

async function createCourse(
  req,
  res
) {
  let transaction = null;

  try {
    const user =
      await getAuthenticatedUser(req);

    assertCourseManagementAccess(user);

    const {
      courseCode,
      courseName,
      description,
      creditHours,
      credits,
      departmentId,
      department,
      semester,
      academicYear,
      maxEnrollment,
      facultyId,
      status,
      lectureHours,
      labHours,
      tutorialHours,
      hsHours,
      category,
      option,
      remark,
      prerequisiteIds,
    } = req.body;

    /* =====================================================
       REQUIRED FIELDS
    ===================================================== */

    if (!courseCode) {
      return res.status(400).json({
        message:
          "Course code is required.",
      });
    }

    if (!courseName) {
      return res.status(400).json({
        message:
          "Course name is required.",
      });
    }

    if (
      creditHours === undefined &&
      credits === undefined
    ) {
      return res.status(400).json({
        message:
          "Credit hours are required.",
      });
    }

    if (!semester) {
      return res.status(400).json({
        message:
          "Semester is required.",
      });
    }

    if (
      academicYear === undefined ||
      academicYear === null ||
      academicYear === ""
    ) {
      return res.status(400).json({
        message:
          "Academic year is required.",
      });
    }

    const normalizedCode =
      normalizeCode(courseCode);

    if (!normalizedCode) {
      return res.status(400).json({
        message:
          "Course code cannot be empty.",
      });
    }

    /*
      ======================================================
      MAIN FIX:
      Department Head gets department from authenticated user.
      Admin / Registrar gets department from request.
      ======================================================
    */

    const finalDepartmentId =
      getEffectiveDepartmentId(
        user,
        departmentId
      );

    /* =====================================================
       TRANSACTION
    ===================================================== */

    transaction =
      await Course.sequelize.transaction();

    /* =====================================================
       DEPARTMENT
    ===================================================== */

    const selectedDepartment =
      await validateDepartment(
        finalDepartmentId,
        transaction
      );

    /* =====================================================
       DEPARTMENT HEAD RESTRICTION
    ===================================================== */

    assertOwnDepartment(
      user,
      finalDepartmentId
    );

    /* =====================================================
       DUPLICATE COURSE CODE
    ===================================================== */

    const existingCourse =
      await Course.findOne({
        where: {
          courseCode:
            normalizedCode,
        },

        transaction,
      });

    if (existingCourse) {
      await rollbackSafely(
        transaction
      );

      return res.status(409).json({
        message:
          "A course with this course code already exists.",
      });
    }

    /* =====================================================
       CREDITS
    ===================================================== */

    const normalizedCreditHours =
      parseCreditHours(
        creditHours !== undefined
          ? creditHours
          : credits
      );

    const normalizedCredits =
      credits !== undefined
        ? parseCreditHours(credits)
        : normalizedCreditHours;

    /* =====================================================
       WORKLOAD
    ===================================================== */

    const normalizedLectureHours =
      parseNonNegativeNumber(
        lectureHours,
        "Lecture hours"
      );

    const normalizedLabHours =
      parseNonNegativeNumber(
        labHours,
        "Lab hours"
      );

    const normalizedTutorialHours =
      parseNonNegativeNumber(
        tutorialHours,
        "Tutorial hours"
      );

    const normalizedHsHours =
      parseNonNegativeNumber(
        hsHours,
        "HS hours"
      );

    /* =====================================================
       MAXIMUM ENROLLMENT
    ===================================================== */

    const normalizedMaxEnrollment =
      parseMaxEnrollment(
        maxEnrollment
      );

    /* =====================================================
       LECTURE
    ===================================================== */

    const normalizedFacultyId =
      await validateFaculty(
        facultyId,
        finalDepartmentId,
        transaction
      );

    /* =====================================================
       PREREQUISITES
    ===================================================== */

    const normalizedPrerequisiteIds =
      await validatePrerequisites(
        null,
        prerequisiteIds,
        finalDepartmentId,
        transaction
      );

    /* =====================================================
       LEGACY DEPARTMENT TEXT
    ===================================================== */

    const legacyDepartment =
      normalizeText(department) ||
      selectedDepartment.name;

    /* =====================================================
       CREATE COURSE
    ===================================================== */

    const course =
      await Course.create(
        {
          courseCode:
            normalizedCode,

          courseName:
            String(courseName).trim(),

          description:
            normalizeText(description),

          creditHours:
            normalizedCreditHours,

          credits:
            normalizedCredits,

          departmentId:
            finalDepartmentId,

          department:
            legacyDepartment,

          semester:
            String(semester)
              .trim()
              .toUpperCase(),

          academicYear:
            String(academicYear).trim(),

          maxEnrollment:
            normalizedMaxEnrollment,

          facultyId:
            normalizedFacultyId,

          lectureHours:
            normalizedLectureHours ?? 0,

          labHours:
            normalizedLabHours ?? 0,

          tutorialHours:
            normalizedTutorialHours ?? 0,

          hsHours:
            normalizedHsHours ?? 0,

          category:
            normalizeText(category)
              ? String(category)
                  .trim()
                  .toUpperCase()
              : null,

          option:
            normalizeText(option),

          remark:
            normalizeText(remark),

          status:
            status
              ? String(status)
                  .trim()
                  .toUpperCase()
              : "ACTIVE",
        },
        {
          transaction,
        }
      );

    /* =====================================================
       SAVE PREREQUISITES
    ===================================================== */

    if (
      normalizedPrerequisiteIds.length
    ) {
      await CoursePrerequisite.bulkCreate(
        normalizedPrerequisiteIds.map(
          (prerequisiteCourseId) => ({
            courseId: course.id,
            prerequisiteCourseId,
          })
        ),
        {
          transaction,
          ignoreDuplicates: true,
        }
      );
    }

    /* =====================================================
       COMMIT
    ===================================================== */

    await transaction.commit();

    /* =====================================================
       RETURN CREATED COURSE
    ===================================================== */

    const createdCourse =
      await Course.findByPk(
        course.id,
        {
          include:
            courseInclude(),
        }
      );

    return res.status(201).json({
      message:
        "Course created successfully.",

      course:
        createdCourse,
    });
  } catch (error) {
    if (transaction) {
      await rollbackSafely(
        transaction
      );
    }

    console.error(
      "createCourse error:",
      error
    );

    if (
      error.name ===
      "SequelizeValidationError"
    ) {
      return res.status(400).json({
        message:
          error.errors?.[0]?.message ||
          "Invalid course data.",
      });
    }

    if (
      error.name ===
      "SequelizeUniqueConstraintError"
    ) {
      return res.status(409).json({
        message:
          error.errors?.[0]?.message ||
          "A course with this information already exists.",
      });
    }

    const message =
      error.message ||
      "Failed to create course.";

    const isAuthorizationError =
      message.includes(
        "authorized"
      ) ||
      message.includes(
        "own department"
      ) ||
      message.includes(
        "not assigned"
      ) ||
      message.includes(
        "inactive"
      );

    return res.status(
      isAuthorizationError
        ? 403
        : 400
    ).json({
      message,
    });
  }
}

/* =========================================================
   UPDATE COURSE
========================================================= */

async function updateCourse(
  req,
  res
) {
  let transaction = null;

  try {
    const user =
      await getAuthenticatedUser(req);

    assertCourseManagementAccess(user);

    const courseId =
      parsePositiveInteger(
        req.params.id,
        "Course ID"
      );

    transaction =
      await Course.sequelize.transaction();

    /* =====================================================
       LOAD COURSE
    ===================================================== */

    const course =
      await Course.findByPk(
        courseId,
        {
          transaction,
          lock:
            transaction.LOCK.UPDATE,
        }
      );

    if (!course) {
      await rollbackSafely(
        transaction
      );

      return res.status(404).json({
        message:
          "Course not found.",
      });
    }

    /* =====================================================
       DEPARTMENT ACCESS ON EXISTING COURSE
    ===================================================== */

    if (
      user.role ===
      ROLES.DEPARTMENT_HEAD
    ) {
      if (
        !course.departmentId ||
        Number(course.departmentId) !==
          Number(user.departmentId)
      ) {
        await rollbackSafely(
          transaction
        );

        return res.status(403).json({
          message:
            "You can update courses only in your own department.",
        });
      }
    }

    const {
      courseCode,
      courseName,
      description,
      creditHours,
      credits,
      departmentId,
      department,
      semester,
      academicYear,
      maxEnrollment,
      facultyId,
      status,
      lectureHours,
      labHours,
      tutorialHours,
      hsHours,
      category,
      option,
      remark,
      prerequisiteIds,
    } = req.body;

    /* =====================================================
       DETERMINE FINAL DEPARTMENT
    ===================================================== */

    let finalDepartmentId;

    if (
      user.role === ROLES.DEPARTMENT_HEAD
    ) {
      /*
        Department Head cannot move a course
        to another department.

        Always use authenticated department.
      */

      if (!user.departmentId) {
        await rollbackSafely(
          transaction
        );

        return res.status(403).json({
          message:
            "Your account is not assigned to a department.",
        });
      }

      finalDepartmentId =
        parsePositiveInteger(
          user.departmentId,
          "Department ID"
        );
    } else {
      /*
        Admin / Registrar can change department.
        If no departmentId is provided, keep
        the existing department.
      */

      if (
        departmentId !== undefined
      ) {
        finalDepartmentId =
          parsePositiveInteger(
            departmentId,
            "Department ID"
          );
      } else {
        finalDepartmentId =
          Number(course.departmentId);
      }
    }

    if (!finalDepartmentId) {
      await rollbackSafely(
        transaction
      );

      return res.status(400).json({
        message:
          "Course must be assigned to a department.",
      });
    }

    /* =====================================================
       OWN DEPARTMENT CHECK
    ===================================================== */

    assertOwnDepartment(
      user,
      finalDepartmentId
    );

    /* =====================================================
       VALIDATE DEPARTMENT
    ===================================================== */

    const selectedDepartment =
      await validateDepartment(
        finalDepartmentId,
        transaction
      );

    /* =====================================================
       COURSE CODE
    ===================================================== */

    if (
      courseCode !== undefined
    ) {
      const normalizedCode =
        normalizeCode(courseCode);

      if (!normalizedCode) {
        await rollbackSafely(
          transaction
        );

        return res.status(400).json({
          message:
            "Course code cannot be empty.",
        });
      }

      const duplicate =
        await Course.findOne({
          where: {
            courseCode:
              normalizedCode,

            id: {
              [Op.ne]:
                course.id,
            },
          },

          transaction,
        });

      if (duplicate) {
        await rollbackSafely(
          transaction
        );

        return res.status(409).json({
          message:
            "Another course already uses this course code.",
        });
      }

      course.courseCode =
        normalizedCode;
    }

    /* =====================================================
       COURSE NAME
    ===================================================== */

    if (
      courseName !== undefined
    ) {
      const normalizedName =
        normalizeText(courseName);

      if (!normalizedName) {
        await rollbackSafely(
          transaction
        );

        return res.status(400).json({
          message:
            "Course name cannot be empty.",
        });
      }

      course.courseName =
        normalizedName;
    }

    /* =====================================================
       DESCRIPTION
    ===================================================== */

    if (
      description !== undefined
    ) {
      course.description =
        normalizeText(
          description
        );
    }

    /* =====================================================
       CREDIT HOURS
    ===================================================== */

    if (
      creditHours !== undefined ||
      credits !== undefined
    ) {
      if (creditHours !== undefined) {
        course.creditHours = parseCreditHours(creditHours);
      }

      if (credits !== undefined) {
        course.credits = parseCreditHours(credits);
      }
    }

    /* =====================================================
       DEPARTMENT
    ===================================================== */

    course.departmentId =
      finalDepartmentId;

    /*
      For Department Head, always use the
      actual department name.

      For Admin / Registrar, respect provided
      legacy department text when available.
    */

    if (
      user.role === ROLES.DEPARTMENT_HEAD
    ) {
      course.department =
        selectedDepartment.name;
    } else if (
      department !== undefined
    ) {
      course.department =
        normalizeText(department) ||
        selectedDepartment.name;
    } else if (
      !course.department
    ) {
      course.department =
        selectedDepartment.name;
    }

    /* =====================================================
       SEMESTER
    ===================================================== */

    if (
      semester !== undefined
    ) {
      course.semester =
        String(semester)
          .trim()
          .toUpperCase();
    }

    /* =====================================================
       ACADEMIC YEAR
    ===================================================== */

    if (
      academicYear !== undefined
    ) {
      course.academicYear =
        String(academicYear).trim();
    }

    /* =====================================================
       MAXIMUM ENROLLMENT
    ===================================================== */

    if (
      maxEnrollment !== undefined
    ) {
      course.maxEnrollment =
        parseMaxEnrollment(
          maxEnrollment
        );
    }

    /* =====================================================
       WORKLOAD HOURS
    ===================================================== */

    if (
      lectureHours !== undefined
    ) {
      course.lectureHours =
        parseNonNegativeNumber(
          lectureHours,
          "Lecture hours"
        );
    }

    if (
      labHours !== undefined
    ) {
      course.labHours =
        parseNonNegativeNumber(
          labHours,
          "Lab hours"
        );
    }

    if (
      tutorialHours !== undefined
    ) {
      course.tutorialHours =
        parseNonNegativeNumber(
          tutorialHours,
          "Tutorial hours"
        );
    }

    if (
      hsHours !== undefined
    ) {
      course.hsHours =
        parseNonNegativeNumber(
          hsHours,
          "HS hours"
        );
    }

    /* =====================================================
       CATEGORY
    ===================================================== */

    if (
      category !== undefined
    ) {
      course.category =
        normalizeText(category)
          ? String(category)
              .trim()
              .toUpperCase()
          : null;
    }

    /* =====================================================
       OPTION
    ===================================================== */

    if (
      option !== undefined
    ) {
      course.option =
        normalizeText(option);
    }

    /* =====================================================
       REMARK
    ===================================================== */

    if (
      remark !== undefined
    ) {
      course.remark =
        normalizeText(remark);
    }

    /* =====================================================
       STATUS
    ===================================================== */

    if (
      status !== undefined
    ) {
      course.status =
        String(status)
          .trim()
          .toUpperCase();
    }

    /* =====================================================
       LECTURE
    ===================================================== */

    if (
      facultyId !== undefined
    ) {
      course.facultyId =
        await validateFaculty(
          facultyId,
          finalDepartmentId,
          transaction
        );
    } else if (
      course.facultyId
    ) {
      /*
        Department may have changed.
        Revalidate existing faculty assignment.
      */

      await validateFaculty(
        course.facultyId,
        finalDepartmentId,
        transaction
      );
    }

    /* =====================================================
       SAVE COURSE
    ===================================================== */

    await course.save({
      transaction,
    });

    /* =====================================================
       PREREQUISITES
    ===================================================== */

    if (
      prerequisiteIds !== undefined
    ) {
      await savePrerequisites(
        course.id,
        prerequisiteIds,
        finalDepartmentId,
        transaction
      );
    }

    /* =====================================================
       COMMIT
    ===================================================== */

    await transaction.commit();

    /* =====================================================
       RETURN UPDATED COURSE
    ===================================================== */

    const updatedCourse =
      await Course.findByPk(
        course.id,
        {
          include:
            courseInclude(),
        }
      );

    return res.status(200).json({
      message:
        "Course updated successfully.",

      course:
        updatedCourse,
    });
  } catch (error) {
    if (transaction) {
      await rollbackSafely(
        transaction
      );
    }

    console.error(
      "updateCourse error:",
      error
    );

    if (
      error.name ===
      "SequelizeValidationError"
    ) {
      return res.status(400).json({
        message:
          error.errors?.[0]?.message ||
          "Invalid course data.",
      });
    }

    if (
      error.name ===
      "SequelizeUniqueConstraintError"
    ) {
      return res.status(409).json({
        message:
          error.errors?.[0]?.message ||
          "Duplicate course data.",
      });
    }

    const message =
      error.message ||
      "Failed to update course.";

    const isAuthorizationError =
      message.includes(
        "authorized"
      ) ||
      message.includes(
        "own department"
      ) ||
      message.includes(
        "not assigned"
      ) ||
      message.includes(
        "inactive"
      );

    return res.status(
      isAuthorizationError
        ? 403
        : 400
    ).json({
      message,
    });
  }
}

/* =========================================================
   DELETE COURSE
========================================================= */

async function deleteCourse(
  req,
  res
) {
  let transaction = null;

  try {
    const user =
      await getAuthenticatedUser(req);

    if (!user) {
      return res.status(401).json({
        message:
          "Authenticated user not found.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message:
          "Your account is inactive.",
      });
    }

    /*
      Course deletion is restricted to
      administrative roles.

      Department Heads manage courses in their
      department, but deletion should not be
      used to remove established academic data.
    */

    if (
      !isAdministrativeRole(user.role)
    ) {
      return res.status(403).json({
        message:
          "Only administrators or registrars can delete courses.",
      });
    }

    const courseId =
      parsePositiveInteger(
        req.params.id,
        "Course ID"
      );

    transaction =
      await Course.sequelize.transaction();

    const course =
      await Course.findByPk(
        courseId,
        {
          transaction,
          lock:
            transaction.LOCK.UPDATE,
        }
      );

    if (!course) {
      await rollbackSafely(
        transaction
      );

      return res.status(404).json({
        message:
          "Course not found.",
      });
    }

    /*
      Remove prerequisite relationships
      in both directions.
    */

    await CoursePrerequisite.destroy({
      where: {
        [Op.or]: [
          {
            courseId:
              course.id,
          },
          {
            prerequisiteCourseId:
              course.id,
          },
        ],
      },

      transaction,
    });

    /*
      Delete course.
    */

    await course.destroy({
      transaction,
    });

    await transaction.commit();

    return res.status(200).json({
      message:
        "Course deleted successfully.",
    });
  } catch (error) {
    if (transaction) {
      await rollbackSafely(
        transaction
      );
    }

    console.error(
      "deleteCourse error:",
      error
    );

    /*
      Foreign-key constraints commonly mean
      the course is already referenced by
      enrollments, sections, curriculum,
      grades, etc.
    */

    if (
      error.name ===
        "SequelizeForeignKeyConstraintError" ||
      error.name ===
        "SequelizeDatabaseError"
    ) {
      return res.status(409).json({
        message:
          "This course is already used by other academic records and cannot be deleted. Deactivate it instead.",
      });
    }

    return res.status(500).json({
      message:
        error.message ||
        "Failed to delete course.",
    });
  }
}

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
};
