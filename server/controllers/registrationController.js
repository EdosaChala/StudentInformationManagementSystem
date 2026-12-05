const { Op } = require("sequelize");

const Enrollment = require("../models/Enrollment");
const Student = require("../models/Student");
const Course = require("../models/Course");
const CourseSection = require("../models/CourseSection");
const AcademicTerm = require("../models/AcademicTerm");
const CoursePrerequisite = require("../models/CoursePrerequisite");
const Grade = require("../models/Grade");
const User = require("../models/User");
const Program = require("../models/Program");
const Department = require("../models/Department");
const Curriculum = require("../models/Curriculum");
const CurriculumCourse = require("../models/CurriculumCourse");
const {
  validateStudentGpaForRegistration,
} = require("../services/gpaService");
const {
  assertStudentSemesterRegistered,
} = require("../services/semesterRegistrationService");
const {
  validateFreshmanRetakeClearance,
} = require("../services/freshmanProgressionService");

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
   STATUS CONSTANTS
========================================================= */

const ENROLLMENT_STATUS = {
  ENROLLED: "ENROLLED",
  DROPPED: "DROPPED",
  COMPLETED: "COMPLETED",
  WITHDRAWN: "WITHDRAWN",
};

/* =========================================================
   HELPERS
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

function parsePositiveInteger(value, fieldName) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    throw new Error(`${fieldName} is required.`);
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

function normalizeText(value) {
  if (
    value === undefined ||
    value === null
  ) {
    return null;
  }

  const text = String(value).trim();

  return text || null;
}

/* =========================================================
   FIND STUDENT PROFILE FOR AUTHENTICATED USER
========================================================= */

async function getStudentForUser(
  userId,
  transaction = null
) {
  if (!userId) {
    return null;
  }

  return Student.findOne({
    where: {
      userId,
    },

    include: [
      {
        model: User,
        as: "user",
        attributes: [
          "id",
          "firstName",
          "lastName",
          "email",
          "role",
          "isActive",
        ],
        required: false,
      },

      {
        model: Program,
        as: "program",
        include: [
          {
            model: Department,
            as: "department",
            include: [
              {
                model: require("../models/College"),
                as: "college",
                required: false,
              },
            ],
            required: false,
          },
        ],
        required: false,
      },

      {
        model: Curriculum,
        as: "curriculum",
        required: false,
      },
    ],

    transaction,
  });
}

/* =========================================================
   FIND STUDENT BY ID
========================================================= */

async function getStudentById(
  studentId,
  transaction = null
) {
  return Student.findByPk(studentId, {
    include: [
      {
        model: User,
        as: "user",
        attributes: [
          "id",
          "firstName",
          "lastName",
          "email",
          "role",
          "isActive",
        ],
        required: false,
      },

      {
        model: Program,
        as: "program",
        include: [
          {
            model: Department,
            as: "department",
            required: false,
          },
        ],
        required: false,
      },

      {
        model: Curriculum,
        as: "curriculum",
        required: false,
      },
    ],

    transaction,
  });
}

/* =========================================================
   FIND CURRENT ACADEMIC TERM
========================================================= */

async function getCurrentAcademicTerm(
  transaction
) {
  let term =
    await AcademicTerm.findOne({
      where: {
        isCurrent: true,
      },

      transaction,
    });

  if (!term) {
    term =
      await AcademicTerm.findOne({
        where: {
          termStatus: "ACTIVE",
        },

        order: [
          [
            "academicYear",
            "DESC",
          ],
          [
            "semester",
            "DESC",
          ],
        ],

        transaction,
      });
  }

  return term;
}

/* =========================================================
   VALIDATE REGISTRATION WINDOW
========================================================= */

function validateRegistrationWindow(
  term
) {
  if (!term) {
    throw new Error(
      "No current academic term is available."
    );
  }

  if (
    term.termStatus &&
    term.termStatus !== "ACTIVE"
  ) {
    throw new Error(
      "The current academic term is not active."
    );
  }

  if (
    term.registrationStatus !== "OPEN"
  ) {
    throw new Error(
      "Course registration is currently closed."
    );
  }

  const now = new Date();

  if (
    term.registrationStart &&
    now <
      new Date(term.registrationStart)
  ) {
    throw new Error(
      "Course registration has not started yet."
    );
  }

  if (
    term.registrationEnd &&
    now >
      new Date(term.registrationEnd)
  ) {
    throw new Error(
      "The course registration period has ended."
    );
  }
}

/* =========================================================
   LOAD COURSE SECTION
========================================================= */

async function loadCourseSection(
  courseSectionId,
  transaction
) {
  const section =
    await CourseSection.findByPk(
      courseSectionId,
      {
        include: [
          {
            model: Course,
            required: true,
          },

          {
            model: AcademicTerm,
            required: true,
          },

          {
            model: User,
            required: false,
          },
        ],

        transaction,

        lock:
          transaction
            ? transaction.LOCK.UPDATE
            : undefined,
      }
    );

  return section;
}

/* =========================================================
   VALIDATE COURSE SECTION
========================================================= */

function validateCourseSection(
  section,
  currentTerm
) {
  if (!section) {
    throw new Error(
      "Course section not found."
    );
  }

  if (!section.course) {
    throw new Error(
      "The selected course section has no associated course."
    );
  }

  if (!section.academicTerm) {
    throw new Error(
      "The selected course section has no academic term."
    );
  }

  if (
    section.status !== "OPEN"
  ) {
    throw new Error(
      "The selected course section is not open for registration."
    );
  }

  if (
    Number(section.academicTerm.id) !==
    Number(currentTerm.id)
  ) {
    throw new Error(
      "The selected course section does not belong to the current academic term."
    );
  }

  if (
    section.course.status &&
    section.course.status !== "ACTIVE"
  ) {
    throw new Error(
      "The selected course is inactive."
    );
  }
}

/* =========================================================
   CHECK SECTION CAPACITY
========================================================= */

async function validateSectionCapacity(
  section,
  transaction
) {
  if (
    section.capacity === null ||
    section.capacity === undefined
  ) {
    return;
  }

  const currentCount =
    await Enrollment.count({
      where: {
        courseSectionId:
          section.id,

        status:
          ENROLLMENT_STATUS.ENROLLED,
      },

      transaction,
    });

  if (
    currentCount >=
    Number(section.capacity)
  ) {
    throw new Error(
      "The selected course section is full."
    );
  }
}

/* =========================================================
   CHECK DUPLICATE COURSE REGISTRATION
========================================================= */

async function validateDuplicateRegistration(
  studentId,
  courseId,
  academicTermId,
  transaction
) {
  const existing =
    await Enrollment.findOne({
      where: {
        studentId,
        courseId,

        academicTermId:
          academicTermId || {
            [Op.is]: null,
          },

        status: {
          [Op.in]: [
            ENROLLMENT_STATUS.ENROLLED,
            ENROLLMENT_STATUS.COMPLETED,
          ],
        },
      },

      transaction,
    });

  if (existing) {
    throw new Error(
      "The student is already registered for this course in the current academic term."
    );
  }
}

/* =========================================================
   CHECK PREREQUISITES
========================================================= */

async function validatePrerequisitesForStudent(
  studentId,
  courseId,
  transaction
) {
  const prerequisites =
    await CoursePrerequisite.findAll({
      where: {
        courseId,
      },

      attributes: [
        "courseId",
        "prerequisiteCourseId",
      ],

      transaction,
    });

  if (
    prerequisites.length === 0
  ) {
    return;
  }

  const prerequisiteIds =
    prerequisites.map(
      (item) =>
        Number(
          item.prerequisiteCourseId
        )
    );

  const completedEnrollments =
    await Enrollment.findAll({
      where: {
        studentId,

        courseId: {
          [Op.in]: prerequisiteIds,
        },

        status:
          ENROLLMENT_STATUS.COMPLETED,
      },

      include: [
        {
          model: Grade,
          required: false,
        },
      ],

      transaction,
    });

  const completedMap =
    new Map();

  for (
    const enrollment of
    completedEnrollments
  ) {
    let passed = true;

    /*
      If a grade exists, require at least
      2.00 grade points according to the
      SIMS passing-grade rule.
    */

    if (enrollment.grade) {
      if (
        enrollment.grade.gradePoints !==
        null &&
        Number(
          enrollment.grade.gradePoints
        ) < 2
      ) {
        passed = false;
      }
    }

    if (passed) {
      completedMap.set(
        Number(
          enrollment.courseId
        ),
        true
      );
    }
  }

  const missingIds =
    prerequisiteIds.filter(
      (id) =>
        !completedMap.has(id)
    );

  if (missingIds.length === 0) {
    return;
  }

  const missingCourses =
    await Course.findAll({
      where: {
        id: {
          [Op.in]: missingIds,
        },
      },

      attributes: [
        "id",
        "courseCode",
        "courseName",
      ],

      transaction,
    });

  const names =
    missingCourses.map(
      (course) =>
        `${course.courseCode} - ${course.courseName}`
    );

  throw new Error(
    `Prerequisite course(s) not completed: ${names.join(
      ", "
    )}.`
  );
}

/* =========================================================
   VALIDATE CURRICULUM COURSE
========================================================= */

async function validateCurriculumCourse(
  student,
  course,
  semester,
  yearLevel,
  transaction
) {
  /*
    Curriculum validation is performed only
    when the student has a curriculum and
    year level is supplied.

    This allows existing legacy students to
    continue working while new academic
    registration follows the curriculum.
  */

  if (
    !student.curriculumId ||
    yearLevel === undefined ||
    yearLevel === null
  ) {
    return;
  }

  const numericYearLevel =
    Number(yearLevel);

  if (
    !Number.isInteger(
      numericYearLevel
    ) ||
    numericYearLevel <= 0
  ) {
    throw new Error(
      "Year of study must be a positive integer."
    );
  }

  const curriculumCourse =
    await CurriculumCourse.findOne({
      where: {
        curriculumId:
          student.curriculumId,

        courseId:
          course.id,

        yearLevel:
          numericYearLevel,

        semester:
          String(semester)
            .trim()
            .toUpperCase(),
      },

      transaction,
    });

  if (!curriculumCourse) {
    throw new Error(
      "This course is not assigned to the student's curriculum for the selected year and semester."
    );
  }
}

/* =========================================================
   COURSE DEPARTMENT ACCESS
========================================================= */

function validateDepartmentAccess(
  user,
  student,
  course
) {
  if (
    !user ||
    !student ||
    !course
  ) {
    return;
  }

  if (
    !student.program ||
    !student.program.department
  ) {
    return;
  }

  const studentDepartmentId =
    student.program.department.id;

  const courseDepartmentId =
    course.departmentId;

  /*
    Faculty / Department Head can only
    operate within their own department.
  */

  if (
    user.role ===
      ROLES.DEPARTMENT_HEAD ||
    user.role === ROLES.LECTURE
  ) {
    if (
      !user.departmentId
    ) {
      throw new Error(
        "Your account is not assigned to a department."
      );
    }

    if (
      Number(
        user.departmentId
      ) !==
      Number(
        studentDepartmentId
      )
    ) {
      throw new Error(
        "You cannot access students outside your department."
      );
    }

    if (
      courseDepartmentId &&
      Number(
        user.departmentId
      ) !==
      Number(
        courseDepartmentId
      )
    ) {
      throw new Error(
        "You cannot register a course outside your department."
      );
    }
  }
}

/* =========================================================
   BUILD ENROLLMENT INCLUDE
========================================================= */

function enrollmentInclude(role = null) {
  return [
    {
      model: Student,
      include: [
        {
          model: User,
          as: "user",
          attributes: [
            "id",
            "firstName",
            "lastName",
            "email",
          ],
          required: false,
        },

        {
          model: Program,
          as: "program",
          include: [
            {
              model: Department,
              as: "department",
              required: false,
            },
          ],
          required: false,
        },

        {
          model: Curriculum,
          as: "curriculum",
          required: false,
        },
      ],

      required: true,
    },

    {
      model: Course,
      required: true,
    },

    {
      model: CourseSection,
      required: false,
      include: [
        {
          model: AcademicTerm,
          required: false,
        },
      ],
    },

    {
      model: Grade,
      required: false,
      where: ["ADMIN", "REGISTRAR"].includes(role)
        ? { gradeStatus: "APPROVED" }
        : undefined,
    },
  ];
}

/* =========================================================
   CREATE REGISTRATION
========================================================= */

async function registerCourse(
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
      A student normally registers personally.
      Admin/Registrar can also register on behalf
      of a student.
    */

    const requestedStudentId =
      req.body.studentId;

    let student = null;

    if (
      user.role === ROLES.STUDENT
    ) {
      student =
        await getStudentForUser(
          user.id
        );

      if (!student) {
        return res.status(404).json({
          message:
            "Student profile not found for this account.",
        });
      }
    } else if (
      isAdministrativeRole(
        user.role
      ) ||
      user.role ===
        ROLES.DEPARTMENT_HEAD
    ) {
      if (!requestedStudentId) {
        return res.status(400).json({
          message:
            "Student ID is required.",
        });
      }

      student =
        await getStudentById(
          parsePositiveInteger(
            requestedStudentId,
            "Student ID"
          )
        );

      if (!student) {
        return res.status(404).json({
          message:
            "Student not found.",
        });
      }
    } else {
      return res.status(403).json({
        message:
          "You are not authorized to register courses.",
      });
    }

    if (
      student.status !==
      "ACTIVE"
    ) {
      return res.status(400).json({
        message:
          "Only active students can register courses.",
      });
    }

    const courseSectionId =
      parsePositiveInteger(
        req.body.courseSectionId,
        "Course section ID"
      );

    const yearLevel =
      req.body.yearLevel ??
      req.body.year ??
      null;

    transaction =
      await Enrollment.sequelize.transaction();

    /* Current term */

    const currentTerm =
      await getCurrentAcademicTerm(
        transaction
      );

    validateRegistrationWindow(
      currentTerm
    );

    await validateStudentGpaForRegistration(
      student,
      currentTerm,
      transaction
    );

    if (user.role === ROLES.STUDENT) {
      await assertStudentSemesterRegistered(
        student.id,
        currentTerm.id,
        transaction
      );
    }

    /* Course section */

    const section =
      await loadCourseSection(
        courseSectionId,
        transaction
      );

    validateCourseSection(
      section,
      currentTerm
    );

    const course =
      section.course;

    /* Department access */

    validateDepartmentAccess(
      user,
      student,
      course
    );

    /* Semester */

    const semester =
      String(
        currentTerm.semester
      )
        .trim()
        .toUpperCase();

    if (
      String(course.semester)
        .trim()
        .toUpperCase() !==
      semester
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "The selected course does not belong to the current semester.",
      });
    }

    /* Capacity */

    await validateSectionCapacity(
      section,
      transaction
    );

    /* Duplicate */

    await validateDuplicateRegistration(
      student.id,
      course.id,
      currentTerm.id,
      transaction
    );

    /* Prerequisites */

    await validatePrerequisitesForStudent(
      student.id,
      course.id,
      transaction
    );

    /* Curriculum */

    await validateCurriculumCourse(
      student,
      course,
      semester,
      yearLevel,
      transaction
    );

    /*
      Enrollment.year represents year of study,
      not the calendar academic year.
    */

    if (
      yearLevel === null ||
      yearLevel === undefined ||
      yearLevel === ""
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Year of study is required for course registration.",
      });
    }

    const numericYearLevel =
      parsePositiveInteger(
        yearLevel,
        "Year of study"
      );

    await validateFreshmanRetakeClearance(student.id, numericYearLevel, { student });

    /* Enrollment */

    const enrollment =
      await Enrollment.create(
        {
          studentId:
            student.id,

          courseId:
            course.id,

          courseSectionId:
            section.id,

          semester,

          year:
            numericYearLevel,

          status:
            ENROLLMENT_STATUS.ENROLLED,

          enrollmentDate:
            new Date(),
        },

        {
          transaction,
        }
      );

    await transaction.commit();

    const createdEnrollment =
      await Enrollment.findByPk(
        enrollment.id,
        {
          include:
            enrollmentInclude(),
        }
      );

    return res.status(201).json({
      message:
        "Course registered successfully.",

      enrollment:
        createdEnrollment,
    });
  } catch (error) {
    if (transaction) {
      try {
        if (!transaction.finished) {
          await transaction.rollback();
        }
      } catch (rollbackError) {
        console.error(
          "Registration rollback error:",
          rollbackError
        );
      }
    }

    console.error(
      "registerCourse error:",
      error
    );

    if (
      error.name ===
      "SequelizeValidationError"
    ) {
      return res.status(400).json({
        message:
          error.errors?.[0]?.message ||
          "Invalid registration data.",
      });
    }

    if (
      error.name ===
      "SequelizeUniqueConstraintError"
    ) {
      return res.status(409).json({
        message:
          "This registration already exists.",
      });
    }

    const message =
      error.message ||
      "Failed to register course.";

    return res.status(400).json({
      message,
    });
  }
}

/* =========================================================
   BULK REGISTRATION
========================================================= */

async function bulkRegisterCourses(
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

    if (
      !isAdministrativeRole(
        user.role
      )
    ) {
      return res.status(403).json({
        message:
          "Only administrators or registrars can perform bulk registration.",
      });
    }

    const studentId =
      parsePositiveInteger(
        req.body.studentId,
        "Student ID"
      );

    const courseSectionIds =
      Array.isArray(
        req.body.courseSectionIds
      )
        ? req.body.courseSectionIds
        : [];

    if (
      courseSectionIds.length === 0
    ) {
      return res.status(400).json({
        message:
          "At least one course section is required.",
      });
    }

    const yearLevel =
      parsePositiveInteger(
        req.body.yearLevel ??
          req.body.year,
        "Year of study"
      );

    const uniqueSectionIds =
      [
        ...new Set(
          courseSectionIds.map(
            (id) =>
              Number(id)
          )
        ),
      ];

    transaction =
      await Enrollment.sequelize.transaction();

    const student =
      await getStudentById(
        studentId,
        transaction
      );

    if (!student) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "Student not found.",
      });
    }

    if (
      student.status !==
      "ACTIVE"
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Only active students can register courses.",
      });
    }

    await validateFreshmanRetakeClearance(student.id, yearLevel, { student });

    const currentTerm =
      await getCurrentAcademicTerm(
        transaction
      );

    validateRegistrationWindow(
      currentTerm
    );

    await validateStudentGpaForRegistration(
      student,
      currentTerm,
      transaction
    );

    const created =
      [];

    const skipped =
      [];

    for (
      const sectionId of
      uniqueSectionIds
    ) {
      try {
        const section =
          await loadCourseSection(
            parsePositiveInteger(
              sectionId,
              "Course section ID"
            ),
            transaction
          );

        validateCourseSection(
          section,
          currentTerm
        );

        const course =
          section.course;

        if (
          String(
            course.semester
          )
            .trim()
            .toUpperCase() !==
          String(
            currentTerm.semester
          )
            .trim()
            .toUpperCase()
        ) {
          throw new Error(
            `${course.courseCode} does not belong to the current semester.`
          );
        }

        await validateSectionCapacity(
          section,
          transaction
        );

        await validateDuplicateRegistration(
          student.id,
          course.id,
          currentTerm.id,
          transaction
        );

        await validatePrerequisitesForStudent(
          student.id,
          course.id,
          transaction
        );

        await validateCurriculumCourse(
          student,
          course,
          currentTerm.semester,
          yearLevel,
          transaction
        );

        const enrollment =
          await Enrollment.create(
            {
              studentId:
                student.id,

              courseId:
                course.id,

              courseSectionId:
                section.id,

              semester:
                String(
                  currentTerm.semester
                )
                  .trim()
                  .toUpperCase(),

              year:
                yearLevel,

              status:
                ENROLLMENT_STATUS.ENROLLED,

              enrollmentDate:
                new Date(),
            },

            {
              transaction,
            }
          );

        created.push(
          enrollment
        );
      } catch (error) {
        skipped.push({
          courseSectionId:
            sectionId,
          reason:
            error.message,
        });
      }
    }

    /*
      Commit even when some courses failed,
      allowing partial-success reporting.
    */

    await transaction.commit();

    return res.status(201).json({
      message:
        "Bulk course registration completed.",

      registeredCount:
        created.length,

      skippedCount:
        skipped.length,

      registered:
        created,

      skipped,
    });
  } catch (error) {
    if (transaction) {
      try {
        if (!transaction.finished) {
          await transaction.rollback();
        }
      } catch (rollbackError) {
        console.error(
          "Bulk registration rollback error:",
          rollbackError
        );
      }
    }

    console.error(
      "bulkRegisterCourses error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to perform bulk registration.",
    });
  }
}

/* =========================================================
   GET ALL REGISTRATIONS
========================================================= */

async function getAllRegistrations(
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

    const where = {};

    /*
      Student can see only own registrations.
    */

    if (
      user.role ===
      ROLES.STUDENT
    ) {
      const student =
        await getStudentForUser(
          user.id
        );

      if (!student) {
        return res.status(404).json({
          message:
            "Student profile not found.",
        });
      }

      where.studentId =
        student.id;
    }

    /*
      Faculty sees registrations for courses
      in their department.
    */

    const include =
      enrollmentInclude(user.role);

    if (
      user.role ===
      ROLES.LECTURE
    ) {
      if (
        !user.departmentId
      ) {
        return res.status(400).json({
          message:
            "Your account is not assigned to a department.",
        });
      }

      include[1].where = {
        departmentId:
          Number(
            user.departmentId
          ),
      };
    }

    /*
      Department Head sees registrations in
      his/her department.
    */

    if (
      user.role ===
      ROLES.DEPARTMENT_HEAD
    ) {
      if (
        !user.departmentId
      ) {
        return res.status(400).json({
          message:
            "Your account is not assigned to a department.",
        });
      }

      include[1].where = {
        departmentId:
          Number(
            user.departmentId
          ),
      };
    }

    if (
      req.query.studentId
    ) {
      const requestedStudentId =
        Number(
          req.query.studentId
        );

      if (
        !Number.isInteger(
          requestedStudentId
        ) ||
        requestedStudentId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid student ID.",
        });
      }

      if (
        user.role ===
        ROLES.STUDENT
      ) {
        const ownStudent =
          await getStudentForUser(
            user.id
          );

        if (
          !ownStudent ||
          Number(
            ownStudent.id
          ) !==
            requestedStudentId
        ) {
          return res.status(403).json({
            message:
              "You can access only your own registrations.",
          });
        }
      }

      where.studentId =
        requestedStudentId;
    }

    if (
      req.query.courseId
    ) {
      where.courseId =
        Number(
          req.query.courseId
        );
    }

    if (
      req.query.courseSectionId
    ) {
      where.courseSectionId =
        Number(
          req.query.courseSectionId
        );
    }

    if (
      req.query.status
    ) {
      where.status =
        String(
          req.query.status
        )
          .trim()
          .toUpperCase();
    }

    if (
      req.query.semester
    ) {
      where.semester =
        String(
          req.query.semester
        )
          .trim()
          .toUpperCase();
    }

    if (
      req.query.year
    ) {
      where.year =
        Number(
          req.query.year
        );
    }

    const enrollments =
      await Enrollment.findAll({
        where,
        include,

        order: [
          [
            "enrollmentDate",
            "DESC",
          ],

          ["id", "DESC"],
        ],
      });

    return res.status(200).json({
      enrollments,
      count:
        enrollments.length,
    });
  } catch (error) {
    console.error(
      "getAllRegistrations error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to load registrations.",
    });
  }
}

/* =========================================================
   GET REGISTRATION BY ID
========================================================= */

async function getRegistrationById(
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

    const enrollmentId =
      parsePositiveInteger(
        req.params.id,
        "Registration ID"
      );

    const enrollment =
      await Enrollment.findByPk(
        enrollmentId,
        {
          include:
            enrollmentInclude(),
        }
      );

    if (!enrollment) {
      return res.status(404).json({
        message:
          "Registration not found.",
      });
    }

    const student =
      enrollment.student;

    const course =
      enrollment.course;

    /* Student ownership */

    if (
      user.role ===
      ROLES.STUDENT
    ) {
      const ownStudent =
        await getStudentForUser(
          user.id
        );

      if (
        !ownStudent ||
        Number(
          ownStudent.id
        ) !==
          Number(
            enrollment.studentId
          )
      ) {
        return res.status(403).json({
          message:
            "You can access only your own registration.",
        });
      }
    }

    /* Department access */

    if (
      user.role ===
        ROLES.DEPARTMENT_HEAD ||
      user.role === ROLES.LECTURE
    ) {
      if (
        !user.departmentId
      ) {
        return res.status(403).json({
          message:
            "Your account is not assigned to a department.",
        });
      }

      if (
        course?.departmentId &&
        Number(
          course.departmentId
        ) !==
          Number(
            user.departmentId
          )
      ) {
        return res.status(403).json({
          message:
            "You cannot access registrations outside your department.",
        });
      }

      if (
        student?.program?.department &&
        Number(
          student.program
            .department.id
        ) !==
          Number(
            user.departmentId
          )
      ) {
        return res.status(403).json({
          message:
            "You cannot access students outside your department.",
        });
      }
    }

    return res.status(200).json({
      enrollment,
    });
  } catch (error) {
    console.error(
      "getRegistrationById error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to load registration.",
    });
  }
}

/* =========================================================
   DROP REGISTRATION
========================================================= */

async function dropRegistration(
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

    const enrollmentId =
      parsePositiveInteger(
        req.params.id,
        "Registration ID"
      );

    transaction =
      await Enrollment.sequelize.transaction();

    const enrollment =
      await Enrollment.findByPk(
        enrollmentId,
        {
          include: [
            {
              model: Student,
              include: [
                {
                  model: User,
                  as: "user",
                  required: false,
                },
              ],
            },

            {
              model: Course,
              required: true,
            },

            {
              model: AcademicTerm,
              required: false,
            },
          ],

          transaction,

          lock:
            transaction.LOCK.UPDATE,
        }
      );

    if (!enrollment) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "Registration not found.",
      });
    }

    /* Student ownership */

    if (
      user.role ===
      ROLES.STUDENT
    ) {
      if (
        !enrollment.student ||
        Number(
          enrollment.student.userId
        ) !== Number(user.id)
      ) {
        await transaction.rollback();

        return res.status(403).json({
          message:
            "You can drop only your own registration.",
        });
      }
    }

    /* Only active enrollment can be dropped */

    if (
      enrollment.status !==
      ENROLLMENT_STATUS.ENROLLED
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Only an active registration can be dropped.",
      });
    }

    /*
      Do not allow dropping after the
      registration period closes unless the
      caller is an administrator.
    */

    if (
      user.role ===
      ROLES.STUDENT
    ) {
      const currentTerm =
        await getCurrentAcademicTerm(
          transaction
        );

      validateRegistrationWindow(
        currentTerm
      );
    }

    enrollment.status =
      ENROLLMENT_STATUS.DROPPED;

    await enrollment.save({
      transaction,
    });

    await transaction.commit();

    return res.status(200).json({
      message:
        "Course registration dropped successfully.",

      enrollmentId:
        enrollment.id,

      status:
        enrollment.status,
    });
  } catch (error) {
    if (transaction) {
      try {
        if (!transaction.finished) {
          await transaction.rollback();
        }
      } catch (rollbackError) {
        console.error(
          "Drop rollback error:",
          rollbackError
        );
      }
    }

    console.error(
      "dropRegistration error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to drop registration.",
    });
  }
}

/* =========================================================
   UPDATE REGISTRATION STATUS
========================================================= */

async function updateRegistrationStatus(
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

    if (
      !isAdministrativeRole(
        user.role
      )
    ) {
      return res.status(403).json({
        message:
          "Only administrators or registrars can update registration status.",
      });
    }

    const enrollmentId =
      parsePositiveInteger(
        req.params.id,
        "Registration ID"
      );

    const status =
      String(
        req.body.status || ""
      )
        .trim()
        .toUpperCase();

    const allowedStatuses =
      Object.values(
        ENROLLMENT_STATUS
      );

    if (
      !allowedStatuses.includes(
        status
      )
    ) {
      return res.status(400).json({
        message:
          `Invalid enrollment status. Allowed values: ${allowedStatuses.join(
            ", "
          )}.`,
      });
    }

    const enrollment =
      await Enrollment.findByPk(
        enrollmentId
      );

    if (!enrollment) {
      return res.status(404).json({
        message:
          "Registration not found.",
      });
    }

    enrollment.status =
      status;

    await enrollment.save();

    const updated =
      await Enrollment.findByPk(
        enrollment.id,
        {
          include:
            enrollmentInclude(),
        }
      );

    return res.status(200).json({
      message:
        "Registration status updated successfully.",

      enrollment:
        updated,
    });
  } catch (error) {
    console.error(
      "updateRegistrationStatus error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to update registration status.",
    });
  }
}

/* =========================================================
   GET STUDENT REGISTRATIONS
========================================================= */

async function getStudentRegistrations(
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

    let studentId;

    if (
      user.role ===
      ROLES.STUDENT
    ) {
      const student =
        await getStudentForUser(
          user.id
        );

      if (!student) {
        return res.status(404).json({
          message:
            "Student profile not found.",
        });
      }

      studentId =
        student.id;
    } else {
      studentId =
        parsePositiveInteger(
          req.params.studentId ||
            req.query.studentId,
          "Student ID"
        );
    }

    const enrollments =
      await Enrollment.findAll({
        where: {
          studentId,
        },

        include:
          enrollmentInclude(),

        order: [
          [
            "enrollmentDate",
            "DESC",
          ],

          ["semester", "ASC"],

          ["year", "ASC"],
        ],
      });

    return res.status(200).json({
      studentId,
      enrollments,
      count:
        enrollments.length,
    });
  } catch (error) {
    console.error(
      "getStudentRegistrations error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to load student registrations.",
    });
  }
}

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
  registerCourse,

  bulkRegisterCourses,

  getAllRegistrations,

  getRegistrationById,

  getStudentRegistrations,

  dropRegistration,

  updateRegistrationStatus,

  /*
    Aliases help maintain compatibility with
    possible existing route/controller names.
  */

  createEnrollment:
    registerCourse,

  getEnrollments:
    getAllRegistrations,

  getEnrollmentById:
    getRegistrationById,

  deleteRegistration:
    dropRegistration,
};
