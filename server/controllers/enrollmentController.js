
const {
  Student,
  User,
  Course,
  Enrollment,
  Grade,
  CourseSection,
  AcademicTerm,
  CurriculumCourse,
  CourseSlip,
  CourseSlipBatch,
  CourseSlipItem,
} = require("../models");

const sequelize =
  require("../config/database");

const {
  Op,
} = require("sequelize");

const {
  MINIMUM_PASSING_GRADE_POINTS,
  MAXIMUM_COURSE_LOAD_CREDITS,
} = require("../config/academicPolicy");
const {
  getFreshmanProgression,
  validateFreshmanRetakeClearance,
} = require("../services/freshmanProgressionService");
const {
  syncStudentCourseSlipEnrollments,
  syncCourseSlipEnrollmentsForCourses,
} = require("../services/courseSlipEnrollmentService");
const {
  validateStudentGpaForRegistration,
} = require("../services/gpaService");
const {
  assertStudentSemesterRegistered,
} = require("../services/semesterRegistrationService");

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

function isManagementRole(role) {
  return [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
  ].includes(role);
}

async function getStudentFromUser(
  userId
) {
  const linked = await Student.findOne({
    where: {
      userId,
    },
  });
  if (linked) return linked;

  const account = await User.findByPk(userId, {
    attributes: ["id", "email", "isActive"],
  });
  if (!account?.email) return null;

  return Student.findOne({
    where: {
      userId: null,
      email: { [Op.iLike]: account.email.trim() },
    },
  });
}

async function getCurrentTerm() {
  return AcademicTerm.findOne({
    where: {
      isCurrent: true,
    },
  });
}

/*
|--------------------------------------------------------------------------
| Validate prerequisites
|--------------------------------------------------------------------------
*/

async function validateCoursePrerequisites(
  studentId,
  courseId
) {
  const course =
    await Course.findByPk(
      courseId,
      {
        include: [
          {
            association:
              "prerequisites",
            attributes: [
              "id",
              "courseCode",
              "courseName",
              "creditHours",
            ],
          },
        ],
      }
    );

  if (!course) {
    throw new Error(
      "Course not found."
    );
  }

  const prerequisites =
    course.prerequisites ||
    [];

  if (
    prerequisites.length === 0
  ) {
    return;
  }

  const missing = [];

  for (
    const prerequisite of prerequisites
  ) {
    const attempts =
      await Enrollment.findAll({
        where: {
          studentId,
          courseId:
            prerequisite.id,
        },

        include: [
          {
            model: Grade,
            as: "grade",
            required: false,
          },
        ],
      });

    const passed =
      attempts.some(
        (attempt) =>
          attempt.grade &&
          Number(
            attempt.grade.gradePoints
          ) >=
            MINIMUM_PASSING_GRADE_POINTS
      );

    if (!passed) {
      missing.push(
        prerequisite.courseCode
      );
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Prerequisite course(s) not passed: ${missing.join(
        ", "
      )}. Minimum passing grade is ${MINIMUM_PASSING_GRADE_POINTS.toFixed(
        2
      )}.`
    );
  }
}

/*
|--------------------------------------------------------------------------
| Current credit load
|--------------------------------------------------------------------------
*/

async function getCurrentCreditLoad(studentId, academicTermId, transaction) {
  const enrollments = await Enrollment.findAll({
    where: { studentId, status: "ENROLLED" },
    include: [
      { model: Course, as: "course", required: true, attributes: ["id", "creditHours"] },
      {
        model: CourseSection,
        as: "courseSection",
        required: true,
        where: { academicTermId },
        attributes: ["id"],
      },
    ],
    transaction,
  });
  const creditsByCourse = new Map(enrollments.map((enrollment) => [
    Number(enrollment.courseId),
    Number(enrollment.course?.creditHours || 0),
  ]));
  const slips = await CourseSlip.findAll({
    where: { studentId },
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        required: true,
        where: { academicTermId, status: { [Op.ne]: "CANCELLED" } },
        attributes: ["id"],
      },
      {
        model: CourseSlipItem,
        as: "items",
        required: true,
        attributes: ["courseId", "creditHours"],
      },
    ],
    transaction,
  });
  for (const slip of slips) {
    for (const item of slip.items || []) {
      if (!creditsByCourse.has(Number(item.courseId))) {
        creditsByCourse.set(Number(item.courseId), Number(item.creditHours || 0));
      }
    }
  }
  return [...creditsByCourse.values()].reduce((total, creditHours) => total + creditHours, 0);
}

/*
|--------------------------------------------------------------------------
| Duplicate course in term
|--------------------------------------------------------------------------
*/

async function hasCourseInTerm(
  studentId,
  courseId,
  academicTermId,
  transaction
) {
  const existing = await Enrollment.findOne({
    where: { studentId, courseId, status: { [Op.in]: ["ENROLLED", "COMPLETED"] } },
    include: [{
      model: CourseSection,
      as: "courseSection",
      required: true,
      where: { academicTermId },
      attributes: ["id"],
    }],
    transaction,
  });
  if (existing) return true;
  const slipCourse = await CourseSlip.findOne({
    where: { studentId },
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        required: true,
        where: { academicTermId, status: { [Op.ne]: "CANCELLED" } },
        attributes: ["id"],
      },
      {
        model: CourseSlipItem,
        as: "items",
        required: true,
        where: { courseId },
        attributes: ["id"],
      },
    ],
    transaction,
  });
  return Boolean(slipCourse);
}

async function resolveEnrollmentYearLevel(student, courseId, academicTermId, transaction) {
  const slip = await CourseSlip.findOne({
    where: { studentId: student.id },
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        required: true,
        where: { academicTermId, status: { [Op.ne]: "CANCELLED" } },
        attributes: ["yearLevel"],
      },
      {
        model: CourseSlipItem,
        as: "items",
        required: true,
        where: { courseId },
        attributes: ["id"],
      },
    ],
    order: [["id", "DESC"]],
    transaction,
  });
  const slipYearLevel = Number(slip?.batch?.yearLevel);
  if (Number.isInteger(slipYearLevel) && slipYearLevel >= 1 && slipYearLevel <= 10) {
    return slipYearLevel;
  }
  const studentYearLevel = Number(student.yearLevel);
  if (Number.isInteger(studentYearLevel) && studentYearLevel >= 1 && studentYearLevel <= 10) {
    return studentYearLevel;
  }
  return null;
}

/*
|--------------------------------------------------------------------------
| Get all enrollments
|--------------------------------------------------------------------------
*/

async function getAllEnrollments(
  req,
  res
) {
  try {
    const where = {};

    if (req.query.studentId) {
      where.studentId =
        Number(
          req.query.studentId
        );
    }

    if (req.query.courseId) {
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

    if (req.query.year) {
      where.year =
        Number(
          req.query.year
        );
    }

    if (req.query.semester) {
      where.semester =
        String(
          req.query.semester
        ).toUpperCase();
    }

    if (req.query.status) {
      where.status =
        String(
          req.query.status
        ).toUpperCase();
    }

    /*
    |--------------------------------------------------------------------------
    | Faculty sees courses assigned directly to them by the
    | Department Head, as well as sections assigned to them.
    |--------------------------------------------------------------------------
    */

    if (
      req.user.role ===
      "LECTURE"
    ) {
      if (!req.user.departmentId) {
        return res.status(200).json({
          enrollments: [],
          count: 0,
        });
      }

      const assignedSections = await CourseSection.findAll({
        where: {
          facultyId: Number(req.user.id),
        },
        attributes: ["id", "courseId"],
        include: [
          {
            model: Course,
            as: "course",
            attributes: ["id", "departmentId"],
            required: true,
            where: {
              departmentId: Number(req.user.departmentId),
            },
          },
        ],
      });

      const assignedSectionIds = assignedSections.map(
        (section) => Number(section.id)
      );

      const assignedSectionCourseIds = [
        ...new Set(
          assignedSections
            .map((section) => Number(section.courseId))
            .filter(Number.isInteger)
        ),
      ];

      const assignedCourses = await Course.findAll({
        where: {
          facultyId: Number(req.user.id),
          departmentId: Number(req.user.departmentId),
        },
        attributes: ["id"],
      });

      const assignedCourseIds = assignedCourses.map(
        (course) => Number(course.id)
      );

      const facultyEnrollmentScopes = [];

      if (assignedSectionIds.length > 0) {
        facultyEnrollmentScopes.push({
          courseSectionId: {
            [Op.in]: assignedSectionIds,
          },
        });
      }

      if (assignedCourseIds.length > 0) {
        facultyEnrollmentScopes.push({
          courseId: {
            [Op.in]: assignedCourseIds,
          },
        });
      }

      // Older registrations may not have a courseSectionId. Include them only
      // when the course matches a section assigned to this faculty member.
      if (assignedSectionCourseIds.length > 0) {
        facultyEnrollmentScopes.push({
          courseId: {
            [Op.in]: assignedSectionCourseIds,
          },
          courseSectionId: null,
        });
      }

      if (facultyEnrollmentScopes.length === 0) {
        return res.status(200).json({
          enrollments: [],
          count: 0,
        });
      }

      where[Op.and] = [
        ...(where[Op.and] || []),
        { [Op.or]: facultyEnrollmentScopes },
      ];

      await syncCourseSlipEnrollmentsForCourses([
        ...assignedCourseIds,
        ...assignedSectionCourseIds,
      ]);
    }

    const enrollments =
      await Enrollment.findAll({
        where,

        include: [
          {
            model: Student,
            as: "student",
            attributes: [
              "id",
              "studentId",
              "firstName",
              "lastName",
              "email",
              "status",
            ],
          },

          {
            model: Course,
            as: "course",
            attributes: [
              "id",
              "courseCode",
              "courseName",
              "creditHours",
            ],
          },

          {
            model: CourseSection,
            as: "courseSection",
            required: false,

            include: [
              {
                model: AcademicTerm,
                as: "academicTerm",
                attributes: [
                  "id",
                  "academicYear",
                  "semester",
                  "isCurrent",
                  "registrationStatus",
                ],
              },
            ],
          },

          {
            model: Grade,
            as: "grade",
            required: false,
            where: ["ADMIN", "REGISTRAR"].includes(req.user?.role)
              ? { gradeStatus: "APPROVED" }
              : undefined,
            attributes: [
              "id",
              "letterGrade",
              "gradePoints",
              "dateAwarded",
            ],
          },
        ],

        order: [
          [
            "createdAt",
            "DESC",
          ],
        ],
      });

    return res.json({
      enrollments,
      count:
        enrollments.length,
    });
  } catch (error) {
    console.error(
      "Get all enrollments error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load enrollments.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Get my enrollments
|--------------------------------------------------------------------------
*/

async function getMyEnrollments(
  req,
  res
) {
  try {
    const student =
      await getStudentFromUser(
        req.user.id
      );

    if (!student) {
      return res.status(404).json({
        message:
          "No student profile is linked to this account.",
      });
    }

    await syncStudentCourseSlipEnrollments(student.id);

    const enrollments =
      await Enrollment.findAll({
        where: {
          studentId:
            student.id,
        },

        include: [
          {
            model: Course,
            as: "course",
            attributes: [
              "id",
              "courseCode",
              "courseName",
              "creditHours",
            ],

            include: [
              {
                association:
                  "prerequisites",
                attributes: [
                  "id",
                  "courseCode",
                  "courseName",
                ],
                through: {
                  attributes: [],
                },
              },
            ],
          },

          {
            model: CourseSection,
            as: "courseSection",
            required: false,

            include: [
              {
                model: AcademicTerm,
                as: "academicTerm",
                attributes: [
                  "id",
                  "academicYear",
                  "semester",
                  "startDate",
                  "endDate",
                  "registrationStart",
                  "registrationEnd",
                  "registrationStatus",
                  "isCurrent",
                ],
              },
            ],
          },

          {
            model: Grade,
            as: "grade",
            required: false,
            attributes: [
              "id",
              "letterGrade",
              "gradePoints",
              "gradeStatus",
              "dateAwarded",
            ],
          },
        ],

        order: [
          [
            "year",
            "DESC",
          ],
          [
            "semester",
            "ASC",
          ],
          [
            "createdAt",
            "DESC",
          ],
        ],
      });

    return res.json({
      enrollments,
      count:
        enrollments.length,
    });
  } catch (error) {
    console.error(
      "Get my enrollments error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load your enrollments.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Create enrollment
|--------------------------------------------------------------------------
*/

async function createEnrollment(
  req,
  res
) {
  const transaction =
    await sequelize.transaction();

  try {
    let studentId;

    if (
      req.user.role ===
      "STUDENT"
    ) {
      const student =
        await getStudentFromUser(
          req.user.id
        );

      if (!student) {
        await transaction.rollback();

        return res.status(404).json({
          message:
            "No student profile is linked to this account.",
        });
      }

      studentId =
        student.id;
    } else {
      studentId =
        Number(
          req.body.studentId
        );
    }

    const courseSectionId =
      Number(
        req.body.courseSectionId
      );

    if (
      !Number.isInteger(
        studentId
      )
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "A valid student is required.",
      });
    }

    if (
      !Number.isInteger(
        courseSectionId
      )
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "A valid course section is required.",
      });
    }

    const student =
      await Student.findByPk(
        studentId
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
          "Only active students can register for courses.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Section
    |--------------------------------------------------------------------------
    */

    const section =
      await CourseSection.findByPk(
        courseSectionId,
        {
          include: [
            {
              model: Course,
              as: "course",
            },

            {
              model: AcademicTerm,
              as: "academicTerm",
            },
          ],

          transaction,
        }
      );

    if (!section) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "Course section not found.",
      });
    }

    if (
      section.status !==
      "OPEN"
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "This course section is not open for registration.",
      });
    }

    const course =
      section.course;

    const term =
      section.academicTerm;

    if (!course || !term) {
      await transaction.rollback();

      return res.status(500).json({
        message:
          "Course section is missing course or academic term information.",
      });
    }

    await validateStudentGpaForRegistration(
      student,
      term,
      transaction
    );

    /*
    |--------------------------------------------------------------------------
    | Students can register only in the current open term
    |--------------------------------------------------------------------------
    */

    if (
      req.user.role ===
      "STUDENT"
    ) {
      if (!term.isCurrent) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "Students can only register in the current academic term.",
        });
      }

      await assertStudentSemesterRegistered(
        student.id,
        term.id,
        transaction
      );

      /*
      |--------------------------------------------------------------------------
      | Late registration is ALLOWED but flagged
      |--------------------------------------------------------------------------
      |
      | If registration is CLOSED we allow the student to register but mark
      | it as a late registration with the appropriate penalty fee.
      | The penalty is calculated at 100 ETB per day past the deadline.
      |
      */
    }

    /*
    |--------------------------------------------------------------------------
    | Course active
    |--------------------------------------------------------------------------
    */

    if (
      course.status !==
      "ACTIVE"
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "This course is not active.",
      });
    }

    if (req.user.role === "STUDENT") {
      const progression = await getFreshmanProgression(student.id, { student });
      if (progression.outstandingRetakeCourses.length > 0) {
        if (!student.curriculumId) {
          await transaction.rollback();
          return res.status(400).json({
            message: "Assign a curriculum and clear Freshman failed courses before using direct course registration.",
          });
        }
        const curriculumRows = await CurriculumCourse.findAll({
          where: { curriculumId: student.curriculumId, courseId: course.id },
          attributes: ["yearLevel"],
          transaction,
        });
        if (curriculumRows.length === 0) {
          await transaction.rollback();
          return res.status(400).json({
            message: "This course is not in your curriculum; use the academic registration page to choose a valid retake or course.",
          });
        }
        const mappedYears = curriculumRows.map((row) => Number(row.yearLevel));
        if (mappedYears.every((yearLevel) => yearLevel >= 3)) {
          try {
            await validateFreshmanRetakeClearance(student.id, 3, { student });
          } catch (clearanceError) {
            await transaction.rollback();
            return res.status(400).json({ message: clearanceError.message });
          }
        }
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Same course duplicate
    |--------------------------------------------------------------------------
    */

    const alreadyRegistered =
      await hasCourseInTerm(
        studentId,
        course.id,
        term.id,
        transaction
      );

    if (alreadyRegistered) {
      await transaction.rollback();

      return res.status(409).json({
        message:
          `${course.courseCode} is already registered for this student in ${term.academicYear} Semester ${term.semester}.`,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Capacity
    |--------------------------------------------------------------------------
    */

    const enrolledCount =
      await Enrollment.count({
        where: {
          courseSectionId:
            section.id,

          status:
            "ENROLLED",
        },

        transaction,
      });

    if (
      enrolledCount >=
      Number(section.capacity)
    ) {
      await transaction.rollback();

      return res.status(409).json({
        message:
          "This course section is full.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Prerequisites
    |--------------------------------------------------------------------------
    */

    try {
      await validateCoursePrerequisites(
        studentId,
        course.id
      );
    } catch (prerequisiteError) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          prerequisiteError.message,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Maximum course load
    |--------------------------------------------------------------------------
    */

    if (
      req.user.role ===
      "STUDENT"
    ) {
      const currentCredits =
        await getCurrentCreditLoad(
          studentId,
          term.id,
          transaction
        );

      const newCredits =
        currentCredits +
        Number(
          course.creditHours
        );

      if (
        newCredits >
        MAXIMUM_COURSE_LOAD_CREDITS
      ) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            `Maximum course load is ${MAXIMUM_COURSE_LOAD_CREDITS} credits. Current load: ${currentCredits} credits.`,
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Detect late registration
    |--------------------------------------------------------------------------
    |
    | If today's date is after the registration end date, mark the enrollment
    | as a late registration and calculate the penalty fee (100 ETB per day).
    |
    */

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const regEnd = new Date(term.registrationEnd);
    regEnd.setHours(0, 0, 0, 0);

    let isLateRegistration = false;
    let daysLate = 0;
    let penaltyAmount = 0;

    const penaltyStart = term.penaltyRegistrationStart ? new Date(term.penaltyRegistrationStart) : null;
    if (penaltyStart) penaltyStart.setHours(0, 0, 0, 0);
    const penaltyEnd = term.penaltyRegistrationEnd ? new Date(term.penaltyRegistrationEnd) : null;
    if (penaltyEnd) penaltyEnd.setHours(0, 0, 0, 0);
    if (penaltyStart && today > regEnd && today < penaltyStart) {
      await transaction.rollback();
      return res.status(400).json({ message: `Registration is closed until the penalty-registration period starts on ${term.penaltyRegistrationStart}.` });
    }
    if (today > regEnd && (!penaltyEnd || today <= penaltyEnd)) {
      isLateRegistration = true;
      daysLate = Math.ceil(
        (today - regEnd) / (1000 * 60 * 60 * 24)
      );
      penaltyAmount = daysLate * 100;
    }

    if (penaltyEnd && today > penaltyEnd) {
      await transaction.rollback();
      return res.status(400).json({
        message: `Registration closed. The penalty-registration period ended on ${term.penaltyRegistrationEnd}.`,
      });
    }
    /*
    |--------------------------------------------------------------------------
    | Create enrollment
    |--------------------------------------------------------------------------
    */

    const enrollmentYearLevel = await resolveEnrollmentYearLevel(
      student,
      course.id,
      term.id,
      transaction
    );
    if (!enrollmentYearLevel) {
      await transaction.rollback();
      return res.status(400).json({
        message: "A valid student year level or matching course-slip year is required for enrollment.",
      });
    }

    const enrollment =
      await Enrollment.create(
        {
          studentId,
          courseId:
            course.id,

          courseSectionId:
            section.id,

          semester:
            term.semester,

          year: enrollmentYearLevel,

          status:
            "ENROLLED",

          enrollmentDate:
            new Date(),

          isLateRegistration,
          daysLate,
          penaltyAmount,
          penaltyStatus: "UNPAID",
        },
        {
          transaction,
        }
      );

    await transaction.commit();

    /*
    |--------------------------------------------------------------------------
    | Return complete record
    |--------------------------------------------------------------------------
    */

    const result =
      await Enrollment.findByPk(
        enrollment.id,
        {
          include: [
            {
              model: Student,
              as: "student",
            },

            {
              model: Course,
              as: "course",
            },

            {
              model: CourseSection,
              as: "courseSection",
              include: [
                {
                  model: AcademicTerm,
                  as: "academicTerm",
                },

                {
                  model: require("../models").User,
                  as: "faculty",
                  attributes: [
                    "id",
                    "firstName",
                    "lastName",
                    "email",
                  ],
                  required: false,
                },
              ],
            },
          ],
        }
      );

    return res.status(201).json({
      message: isLateRegistration
        ? `Course registration completed successfully. ⚠️ WARNING: You are registering LATE (${daysLate} day${daysLate > 1 ? "s" : ""} past the deadline). You must pay a penalty fee of ${penaltyAmount.toLocaleString()} ETB.`
        : "Course registration completed successfully.",

      isLateRegistration,
      daysLate,
      penaltyAmount,

      enrollment:
        result,
    });
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {}

    console.error(
      "Create enrollment error:",
      error
    );

    return res
      .status(
        error.statusCode || 500
      )
      .json({
        message:
          error.message ||
          "Failed to create enrollment.",
      });
  }
}

/*
|--------------------------------------------------------------------------
| Get enrollment by ID
|--------------------------------------------------------------------------
*/

async function getEnrollmentById(
  req,
  res
) {
  try {
    const id =
      Number(
        req.params.id
      );

    if (!Number.isInteger(id)) {
      return res.status(400).json({
        message:
          "Invalid enrollment ID.",
      });
    }

    const enrollment =
      await Enrollment.findByPk(
        id,
        {
          include: [
            {
              model: Student,
              as: "student",
            },

            {
              model: Course,
              as: "course",
            },

            {
              model: CourseSection,
              as: "courseSection",
              required: false,

              include: [
                {
                  model: AcademicTerm,
                  as: "academicTerm",
                },

                {
                  model: require("../models").User,
                  as: "faculty",
                  attributes: [
                    "id",
                    "firstName",
                    "lastName",
                    "email",
                  ],
                  required: false,
                },
              ],
            },

            {
              model: Grade,
              as: "grade",
              required: false,
              where: ["ADMIN", "REGISTRAR"].includes(req.user?.role)
                ? { gradeStatus: "APPROVED" }
                : undefined,
            },
          ],
        }
      );

    if (!enrollment) {
      return res.status(404).json({
        message:
          "Enrollment not found.",
      });
    }

    if (
      req.user.role ===
      "STUDENT"
    ) {
      const student =
        await getStudentFromUser(
          req.user.id
        );

      if (
        !student ||
        Number(
          enrollment.studentId
        ) !==
          Number(
            student.id
          )
      ) {
        return res.status(403).json({
          message:
            "You are not authorized to view this enrollment.",
        });
      }
    }

    return res.json(
      enrollment
    );
  } catch (error) {
    console.error(
      "Get enrollment by ID error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load enrollment.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Update enrollment status
|--------------------------------------------------------------------------
*/

async function updateEnrollment(
  req,
  res
) {
  try {
    const id =
      Number(
        req.params.id
      );

    const enrollment =
      await Enrollment.findByPk(
        id,
        {
          include: [
            {
              model: Grade,
              as: "grade",
              required: false,
            },
          ],
        }
      );

    if (!enrollment) {
      return res.status(404).json({
        message:
          "Enrollment not found.",
      });
    }

    const allowedStatuses = [
      "ENROLLED",
      "DROPPED",
      "COMPLETED",
      "WITHDRAWN",
    ];

    const status =
      String(
        req.body.status ||
          ""
      ).toUpperCase();

    if (
      !allowedStatuses.includes(
        status
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid enrollment status.",
      });
    }

    if (
      enrollment.grade &&
      status === "DROPPED"
    ) {
      return res.status(400).json({
        message:
          "A graded enrollment cannot be dropped.",
      });
    }

    enrollment.status =
      status;

    await enrollment.save();

    return res.json({
      message:
        "Enrollment updated successfully.",

      enrollment,
    });
  } catch (error) {
    console.error(
      "Update enrollment error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update enrollment.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Delete enrollment
|--------------------------------------------------------------------------
*/

async function deleteEnrollment(
  req,
  res
) {
  try {
    const id =
      Number(
        req.params.id
      );

    const enrollment =
      await Enrollment.findByPk(
        id,
        {
          include: [
            {
              model: Grade,
              as: "grade",
              required: false,
            },
          ],
        }
      );

    if (!enrollment) {
      return res.status(404).json({
        message:
          "Enrollment not found.",
      });
    }

    if (enrollment.grade) {
      return res.status(400).json({
        message:
          "A graded enrollment cannot be deleted. Preserve the academic record.",
      });
    }

    await enrollment.destroy();

    return res.json({
      message:
        "Enrollment deleted successfully.",
    });
  } catch (error) {
    console.error(
      "Delete enrollment error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete enrollment.",
    });
  }
}

module.exports = {
  getAllEnrollments,
  getMyEnrollments,
  createEnrollment,
  getEnrollmentById,
  updateEnrollment,
  deleteEnrollment,
  validateCoursePrerequisites,
  getLateRegistrations,
  updatePenaltyStatus,
};

/*
|--------------------------------------------------------------------------
| Get late registrations
|--------------------------------------------------------------------------
|
| Returns all enrollments that are marked as late registrations.
| Used by Admin and Registrar in the "Penalty Registered Students" sidebar.
|
*/

async function getLateRegistrations(
  req,
  res
) {
  try {
    const where = {
      [Op.or]: [
        { isLateRegistration: true },
        { daysLate: { [Op.gt]: 0 } },
        { penaltyAmount: { [Op.gt]: 0 } },
      ],
    };

    if (req.query.penaltyStatus) {
      where.penaltyStatus = String(
        req.query.penaltyStatus
      ).toUpperCase();
    }

    const enrollments =
      await Enrollment.findAll({
        where,

        include: [
          {
            model: Student,
            as: "student",
            attributes: [
              "id",
              "studentId",
              "firstName",
              "lastName",
              "email",
              "status",
            ],
          },

          {
            model: Course,
            as: "course",
            attributes: [
              "id",
              "courseCode",
              "courseName",
              "creditHours",
            ],
          },

          {
            model: CourseSection,
            as: "courseSection",
            required: false,

            include: [
              {
                model: AcademicTerm,
                as: "academicTerm",
                attributes: [
                  "id",
                  "academicYear",
                  "semester",
                  "registrationStart",
                  "registrationEnd",
                ],
              },
            ],
          },
        ],

        order: [
          ["createdAt", "DESC"],
        ],
      });

    return res.json({
      enrollments,
      count: enrollments.length,
    });
  } catch (error) {
    console.error(
      "Get late registrations error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load late registrations.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Update penalty status
|--------------------------------------------------------------------------
|
| Allows Admin and Registrar to mark a late-registration penalty as
| PAID or WAIVED.
|
*/

async function updatePenaltyStatus(
  req,
  res
) {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(400).json({
        message: "Invalid enrollment ID.",
      });
    }

    const { penaltyStatus } = req.body;

    if (
      !["PAID", "WAIVED", "UNPAID"].includes(
        String(penaltyStatus || "").toUpperCase()
      )
    ) {
      return res.status(400).json({
        message:
          "penaltyStatus must be PAID, WAIVED, or UNPAID.",
      });
    }

    const enrollment =
      await Enrollment.findByPk(id);

    if (!enrollment) {
      return res.status(404).json({
        message: "Enrollment not found.",
      });
    }

    const hasPenalty =
      enrollment.isLateRegistration === true ||
      Number(enrollment.daysLate || 0) > 0 ||
      Number(enrollment.penaltyAmount || 0) > 0;

    if (!hasPenalty) {
      return res.status(400).json({
        message:
          "This enrollment is not a late registration.",
      });
    }

    enrollment.penaltyStatus =
      String(penaltyStatus).toUpperCase();

    await enrollment.save();

    return res.json({
      message: `Penalty status updated to ${enrollment.penaltyStatus}.`,
      enrollment,
    });
  } catch (error) {
    console.error(
      "Update penalty status error:",
      error
    );

    return res.status(500).json({
      message: "Failed to update penalty status.",
    });
  }
}
