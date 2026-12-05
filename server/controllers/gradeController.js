const {
  Grade,
  Enrollment,
  Course,
  CourseSection,
  AcademicTerm,
  User,
  Student,
  Program,
  Department,
  CourseSlip,
  CourseSlipBatch,
  CourseSlipItem,
} = require("../models");


/*
|--------------------------------------------------------------------------
| GRADE POINT TABLE
|--------------------------------------------------------------------------
|
| This preserves your existing SIMS grade-point mapping.
|
*/

const GRADE_POINTS = {
  "A+": 4.00,
  A: 4.00,
  "A-": 3.75,

  "B+": 3.50,
  B: 3.00,
  "B-": 2.75,

  "C+": 2.50,
  C: 2.00,
  "C-": 1.75,

  D: 1.00,
  F: 0.00,
};


/*
|--------------------------------------------------------------------------
| VALID LETTER GRADES
|--------------------------------------------------------------------------
*/

const VALID_LETTER_GRADES =
  Object.keys(GRADE_POINTS);


/*
|--------------------------------------------------------------------------
| HELPER: NORMALIZE LETTER GRADE
|--------------------------------------------------------------------------
*/

function normalizeLetterGrade(value) {
  if (
    typeof value !== "string"
  ) {
    return null;
  }

  return value
    .trim()
    .toUpperCase();
}


/*
|--------------------------------------------------------------------------
| HELPER: CHECK VALID LETTER GRADE
|--------------------------------------------------------------------------
*/

function isValidLetterGrade(
  letterGrade
) {
  return Object.prototype.hasOwnProperty.call(
    GRADE_POINTS,
    letterGrade
  );
}


const ASSESSMENT_COMPONENTS = [
  { mark: "midExam", weight: "midExamWeight" },
  { mark: "quiz", weight: "quizWeight" },
  { mark: "finalExam", weight: "finalExamWeight" },
  { mark: "labExam", weight: "labExamWeight" },
  { mark: "assignment", weight: "assignmentWeight" },
];

function gradeFromScore(score) {
  if (score >= 90) return "A+";
  if (score >= 85) return "A";
  if (score >= 80) return "A-";
  if (score >= 75) return "B+";
  if (score >= 70) return "B";
  if (score >= 65) return "B-";
  if (score >= 60) return "C+";
  if (score >= 50) return "C";
  if (score >= 45) return "C-";
  if (score >= 40) return "D";
  return "F";
}

function normalizeAssessments(body, fallback = null) {
  const values = {};
  const weights = {};
  for (const component of ASSESSMENT_COMPONENTS) {
    const rawMark = body[component.mark] !== undefined
      ? body[component.mark]
      : fallback?.[component.mark];
    const rawWeight = body[component.weight] !== undefined
      ? body[component.weight]
      : fallback?.[component.weight];

    values[component.mark] = rawMark === undefined || rawMark === null || rawMark === ""
      ? null
      : Number(rawMark);
    weights[component.weight] = rawWeight === undefined || rawWeight === null || rawWeight === ""
      ? 0
      : Number(rawWeight);
  }

  if (Object.values(weights).some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
    return { error: "Each assessment allocation must be between 0 and 100%." };
  }
  for (const component of ASSESSMENT_COMPONENTS) {
    const value = values[component.mark];
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > weights[component.weight])) {
      return { error: `The ${component.mark} score must be between 0 and its allocation of ${weights[component.weight]}.` };
    }
  }

  const allocationTotal = Object.values(weights).reduce((sum, value) => sum + value, 0);
  if (Math.abs(allocationTotal - 100) > 0.01) {
    return { error: `Assessment allocations must total exactly 100%. Current total: ${allocationTotal}%.` };
  }

  const unfinished = ASSESSMENT_COMPONENTS.some(
    ({ mark, weight }) => weights[weight] > 0 && values[mark] === null
  );
  const total = unfinished
    ? null
    : ASSESSMENT_COMPONENTS.reduce(
        (sum, { mark }) => sum + (values[mark] ?? 0),
        0
      );
  const roundedTotal = total === null ? null : Number(total.toFixed(2));
  const letterGrade = roundedTotal === null ? null : gradeFromScore(roundedTotal);

  return {
    values,
    weights,
    allocationTotal,
    total: roundedTotal,
    letterGrade,
    gradePoints: letterGrade ? GRADE_POINTS[letterGrade] : null,
    complete: !unfinished,
  };
}

/*
|--------------------------------------------------------------------------
| HELPER: GET LOGGED-IN USER
|--------------------------------------------------------------------------
|
| Do not trust departmentId coming from the frontend.
|
| The backend loads the authenticated user from PostgreSQL.
|
*/

async function getAuthenticatedUser(
  req
) {
  if (!req.user?.id) {
    return null;
  }

  const user =
    await User.findByPk(
      req.user.id,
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
        include: [
          {
            model: Department,
            as: "department",
            required: false,
            attributes: [
              "id",
              "code",
              "name",
              "status",
            ],
          },
        ],
      }
    );

  return user;
}


/*
|--------------------------------------------------------------------------
| HELPER: REQUIRE ACTIVE USER
|--------------------------------------------------------------------------
*/

async function requireActiveUser(
  req,
  res
) {
  const user =
    await getAuthenticatedUser(req);

  if (!user) {
    res.status(401).json({
      message:
        "Authenticated user could not be found.",
    });

    return null;
  }

  if (!user.isActive) {
    res.status(403).json({
      message:
        "Your account is inactive.",
    });

    return null;
  }

  return user;
}


/*
|--------------------------------------------------------------------------
| HELPER: LECTURE DEPARTMENT
|--------------------------------------------------------------------------
*/

async function requireFaculty(
  req,
  res
) {
  const user =
    await requireActiveUser(
      req,
      res
    );

  if (!user) {
    return null;
  }

  if (
    user.role !== "LECTURE"
  ) {
    res.status(403).json({
      message:
        "Only Faculty members can perform this action.",
    });

    return null;
  }

  if (!user.departmentId) {
    res.status(403).json({
      message:
        "Your Faculty account is not assigned to a department.",
    });

    return null;
  }

  return user;
}


/*
|--------------------------------------------------------------------------
| HELPER: DEPARTMENT SCOPE
|--------------------------------------------------------------------------
|
| Verifies that a course belongs to the Faculty's department.
|
| IMPORTANT:
|
| Course.departmentId is authoritative.
| Course.department text is NOT used for authorization.
|
*/

function verifyCourseDepartment(
  course,
  faculty
) {
  if (!course) {
    return {
      allowed: false,
      message: "Course not found.",
    };
  }

  if (!course.departmentId) {
    return {
      allowed: false,
      message:
        "This course has not been assigned to a department. Contact the Registrar.",
    };
  }

  if (
    Number(course.departmentId) !==
    Number(faculty.departmentId)
  ) {
    return {
      allowed: false,
      message:
        "Access denied. This course does not belong to your department.",
    };
  }

  return {
    allowed: true,
  };
}

/*
 * A student enrollment must have one current grade record. Older data can
 * contain duplicate rows for the same enrollment, so return the newest row
 * and keep the Grades page consistent while the database is being repaired.
 */
function keepLatestGradePerEnrollment(grades) {
  const latest = new Map();

  for (const grade of grades) {
    const enrollmentId = grade.enrollmentId || grade.enrollment?.id;
    if (!enrollmentId) {
      latest.set(`grade-${grade.id}`, grade);
      continue;
    }

    const key = String(enrollmentId);
    const current = latest.get(key);
    const gradeTime = new Date(grade.createdAt || 0).getTime();
    const currentTime = new Date(current?.createdAt || 0).getTime();

    if (
      !current ||
      gradeTime > currentTime ||
      (gradeTime === currentTime && Number(grade.id) > Number(current.id))
    ) {
      latest.set(key, grade);
    }
  }

  return Array.from(latest.values());
}


async function studentBelongsToFacultyDepartmentForCourse(enrollment, faculty) {
  const studentDepartmentId = enrollment.student?.program?.departmentId;
  if (studentDepartmentId) {
    return Number(studentDepartmentId) === Number(faculty.departmentId);
  }

  if (!enrollment.student?.id || !enrollment.course?.id) return false;

  const { Op } = require("sequelize");
  const slip = await CourseSlip.findOne({
    where: { studentId: enrollment.student.id },
    attributes: ["id"],
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        attributes: ["id", "departmentId", "status"],
        required: true,
        where: {
          departmentId: faculty.departmentId,
          status: { [Op.ne]: "CANCELLED" },
        },
      },
      {
        model: CourseSlipItem,
        as: "items",
        attributes: ["id", "courseId"],
        required: true,
        where: { courseId: enrollment.course.id },
      },
    ],
  });
  return Boolean(slip);
}

/*
|--------------------------------------------------------------------------
| HELPER: VERIFY LECTURE SECTION OWNERSHIP
|--------------------------------------------------------------------------
|
| Faculty may enter grades only for a section assigned to them.
|
*/

function verifySectionOwnership(
  section,
  faculty
) {
  if (!section) {
    return {
      allowed: false,
      message:
        "Course section not found.",
    };
  }

  if (!section.facultyId) {
    return {
      allowed: false,
      message:
        "This course section has not been assigned to a Faculty member.",
    };
  }

  if (
    Number(section.facultyId) !==
    Number(faculty.id)
  ) {
    return {
      allowed: false,
      message:
        "Access denied. You are not assigned to this course section.",
    };
  }

  return {
    allowed: true,
  };
}


/*
|--------------------------------------------------------------------------
| HELPER: VERIFY ENROLLMENT
|--------------------------------------------------------------------------
|
| Verifies:
|
| Student
| Course
| Course Section
| Academic Term
|
*/

async function getEnrollmentForGrade(
  enrollmentId
) {
  return Enrollment.findByPk(
    enrollmentId,
    {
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
            "programId",
            "curriculumId",
            "status",
          ],

          include: [
            {
              model: Program,
              as: "program",

              attributes: [
                "id",
                "code",
                "name",
                "departmentId",
                "status",
              ],

              include: [
                {
                  model: Department,
                  as: "department",

                  attributes: [
                    "id",
                    "code",
                    "name",
                    "status",
                  ],
                },
              ],
            },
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
            "credits",
            "departmentId",
            "department",
            "semester",
            "academicYear",
            "category",
            "option",
            "remark",
            "status",
            "facultyId",
            "midExamWeight",
            "quizWeight",
            "finalExamWeight",
            "labExamWeight",
            "assignmentWeight",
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
                "termStatus",
                "registrationStatus",
                "isCurrent",
              ],
            },
          ],
        },
      ],
    }
  );
}


/*
|--------------------------------------------------------------------------
| CREATE / START GRADE
|--------------------------------------------------------------------------
|
| Faculty creates a grade draft.
|
| New workflow:
|
| Faculty
|   ↓
| Draft
|   ↓
| Assessment entry
|   ↓
| Publish
|   ↓
| Send to Department Head
|
| NOTE:
| Assessment component persistence will be connected through the
| dedicated assessment models/services we add next.
|
|--------------------------------------------------------------------------
*/

async function createGrade(
  req,
  res
) {
  try {
    const faculty =
      await requireFaculty(
        req,
        res
      );

    if (!faculty) {
      return;
    }

    const {
      enrollmentId,
      letterGrade,
      totalScore,
      gradePoints,
      midExam,
      quiz,
      finalExam,
      labExam,
    } = req.body;

    if (!enrollmentId) {
      return res.status(400).json({
        message:
          "enrollmentId is required.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Get enrollment
    |--------------------------------------------------------------------------
    */

    const enrollment =
      await getEnrollmentForGrade(
        enrollmentId
      );

    if (!enrollment) {
      return res.status(404).json({
        message:
          "Enrollment not found.",
      });
    }

    const assessmentMethod = Object.fromEntries(
      COURSE_ASSESSMENT_WEIGHT_FIELDS.map((field) => [field, enrollment.course?.[field]])
    );
    if (Object.values(assessmentMethod).every((value) => value === null || value === undefined)) {
      return res.status(400).json({ message: "Set this course's assessment method before entering student marks." });
    }
    const assessmentResult = normalizeAssessments({ ...req.body, ...assessmentMethod });
    if (assessmentResult.error) {
      return res.status(400).json({ message: assessmentResult.error });
    }
    const normalizedLetter = assessmentResult.letterGrade;
    if (normalizedLetter && !isValidLetterGrade(normalizedLetter)) {
      return res.status(400).json({ message: "Calculated letter grade is invalid.", allowedGrades: VALID_LETTER_GRADES });
    }

    /*
    |--------------------------------------------------------------------------
    | Enrollment must be active
    |--------------------------------------------------------------------------
    */

    if (
      enrollment.status !==
      "ENROLLED"
    ) {
      return res.status(400).json({
        message:
          "Grades can only be entered for an enrolled student.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Student must exist
    |--------------------------------------------------------------------------
    */

    if (!enrollment.student) {
      return res.status(400).json({
        message:
          "This enrollment is not linked to a student.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Student department check
    |--------------------------------------------------------------------------
    |
    | Student's program department must match Faculty's department.
    |
    */

    const studentDepartmentId = enrollment.student.program?.departmentId;
    const studentDepartmentAllowed = await studentBelongsToFacultyDepartmentForCourse(
      enrollment,
      faculty
    );

    if (!studentDepartmentAllowed) {
      return res.status(403).json({
        message:
          studentDepartmentId
            ? "Access denied. This student does not belong to your department."
            : "This student's program has no department. Grade entry requires a non-cancelled course slip issued by your department for this course.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Course department check
    |--------------------------------------------------------------------------
    */

    const courseAccess =
      verifyCourseDepartment(
        enrollment.course,
        faculty
      );

    if (
      !courseAccess.allowed
    ) {
      return res.status(403).json({
        message:
          courseAccess.message,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Section check
    |--------------------------------------------------------------------------
    |
    | A CourseSection is optional when the Department Head assigned
    | the course directly to this faculty member through Course.facultyId.
    |
    */

    /*
    |--------------------------------------------------------------------------
    | Enrollment Course vs Section Course
    |--------------------------------------------------------------------------
    */

    if (
      enrollment.courseSection &&
      Number(enrollment.courseSection.courseId) !== Number(enrollment.course.id)
    ) {
      return res.status(400).json({
        message:
          "Enrollment course does not match its course section.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Faculty section ownership
    |--------------------------------------------------------------------------
    */

    if (enrollment.courseSection) {
      const sectionAccess = verifySectionOwnership(
        enrollment.courseSection,
        faculty
      );

      if (!sectionAccess.allowed) {
        return res.status(403).json({
          message: sectionAccess.message,
        });
      }
    } else if (Number(enrollment.course.facultyId) !== Number(faculty.id)) {
      return res.status(403).json({
        message: "Access denied. This course is not assigned to you.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Course / term semester consistency
    |--------------------------------------------------------------------------
    */

    if (enrollment.courseSection?.academicTerm) {
      const term =
        enrollment.courseSection
          .academicTerm;

      if (
        enrollment.semester !==
        term.semester
      ) {
        return res.status(400).json({
          message:
            "Enrollment semester does not match the academic term.",
        });
      }

      /*
      * Year here means Year of Study.
      * It is intentionally NOT compared with academicYear.
      */
    }

    /*
    |--------------------------------------------------------------------------
    | Prevent duplicate grade
    |--------------------------------------------------------------------------
    */

    const existingGrade =
      await Grade.findOne({
        where: {
          enrollmentId,
        },
      });

    if (existingGrade) {
      return res.status(409).json({
        message:
          "A grade already exists for this enrollment.",
        grade:
          existingGrade,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Numeric score
    |--------------------------------------------------------------------------
    */

    const normalizedScore = assessmentResult.total;

    const normalizedPoints = assessmentResult.gradePoints;

    /*
    |--------------------------------------------------------------------------
    | Create grade as DRAFT
    |--------------------------------------------------------------------------
    */

    const grade =
      await Grade.create({
        enrollmentId,

        totalScore:
          normalizedScore,

        midExam: assessmentResult.values.midExam,
        quiz: assessmentResult.values.quiz,
        finalExam: assessmentResult.values.finalExam,
        labExam: assessmentResult.values.labExam,
        assignment: assessmentResult.values.assignment,
        midExamWeight: assessmentResult.weights.midExamWeight,
        quizWeight: assessmentResult.weights.quizWeight,
        finalExamWeight: assessmentResult.weights.finalExamWeight,
        labExamWeight: assessmentResult.weights.labExamWeight,
        assignmentWeight: assessmentResult.weights.assignmentWeight,

        letterGrade:
          normalizedLetter,

        gradePoints:
          normalizedPoints,

        gradeStatus:
          "DRAFT",

        dateAwarded:
          null,

        facultyId:
          faculty.id,

        publishedAt:
          null,

        sentToDepartmentHeadAt:
          null,

        reviewedBy:
          null,

        reviewedAt:
          null,

        reviewComment:
          null,
      });

    return res.status(201).json({
      message:
        "Grade draft created successfully.",

      grade,

      workflow: {
        status: "DRAFT",
        nextAction:
          "Enter assessment scores and publish the grade.",
      },
    });
  } catch (error) {
    console.error(
      "Create grade error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to create grade draft.",
      error:
        process.env.NODE_ENV ===
        "development"
          ? error.message
          : undefined,
    });
  }
}


/*
|--------------------------------------------------------------------------
| GET ALL GRADES
|--------------------------------------------------------------------------
|
| Access:
|
| ADMIN
| REGISTRAR
|   → university-wide
|
| DEPARTMENT_HEAD
|   → own department
|
| LECTURE
|   → own assigned courses/sections + own department
|
| STUDENT
|   → only own grades
|
| COLLEGE
|   → no academic grade access
|
|--------------------------------------------------------------------------
*/

async function getAllGrades(
  req,
  res
) {
  try {
    const user =
      await requireActiveUser(
        req,
        res
      );

    if (!user) {
      return;
    }

    const where = {};

    /*
    |--------------------------------------------------------------------------
    | Load grades
    |--------------------------------------------------------------------------
    */

    const grades =
      await Grade.findAll({
        include: [
          {
            model: Enrollment,
            as: "enrollment",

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
                  "programId",
                  "curriculumId",
                  "status",
                ],

                include: [
                  {
                    model: Program,
                    as: "program",

                    attributes: [
                      "id",
                      "code",
                      "name",
                      "departmentId",
                    ],

                    include: [
                      {
                        model: Department,
                        as: "department",

                        attributes: [
                          "id",
                          "code",
                          "name",
                        ],
                      },
                    ],
                  },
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
                  "credits",
                  "departmentId",
                  "department",
                  "semester",
                  "academicYear",
                  "category",
                  "option",
                  "remark",
                ],
              },

              {
                model: CourseSection,
                as: "courseSection",

                include: [
                  {
                    model: AcademicTerm,
                    as: "academicTerm",
                  },
                ],
              },
            ],
          },

          {
            model: User,
            as: "faculty",

            attributes: [
              "id",
              "firstName",
              "lastName",
              "email",
              "role",
              "departmentId",
            ],
          },

          {
            model: User,
            as: "reviewer",

            attributes: [
              "id",
              "firstName",
              "lastName",
              "email",
              "role",
            ],
          },
        ],

        order: [
          ["createdAt", "DESC"],
        ],
      });

    /*
    |--------------------------------------------------------------------------
    | Apply authorization scope
    |--------------------------------------------------------------------------
    */

    let scopedGrades =
      grades;

    /*
    |--------------------------------------------------------------------------
    | ADMIN / REGISTRAR
    |--------------------------------------------------------------------------
    */

    if (
      user.role === "ADMIN" ||
      user.role === "REGISTRAR"
    ) {
      scopedGrades =
        grades.filter(
          (grade) => grade.gradeStatus === "APPROVED"
        );
    }

    /*
    |--------------------------------------------------------------------------
    | DEPARTMENT HEAD
    |--------------------------------------------------------------------------
    */

    else if (
      user.role ===
      "DEPARTMENT_HEAD"
    ) {
      if (!user.departmentId) {
        return res.status(403).json({
          message:
            "Your Department Head account is not assigned to a department.",
        });
      }

      scopedGrades =
        grades.filter(
          (grade) => {
            const departmentId =
              grade.enrollment
                ?.course
                ?.departmentId;

            return (
              Number(
                departmentId
              ) ===
              Number(
                user.departmentId
              )
            );
          }
        );
    }

    /*
    |--------------------------------------------------------------------------
    | LECTURE
    |--------------------------------------------------------------------------
    */

    else if (
      user.role === "LECTURE"
    ) {
      if (!user.departmentId) {
        return res.status(403).json({
          message:
            "Your Faculty account is not assigned to a department.",
        });
      }

      scopedGrades =
        grades.filter(
          (grade) => {
            const facultyId =
              grade.facultyId;

            const course =
              grade.enrollment
                ?.course;

            const courseDepartmentId =
              course?.departmentId;

            /*
            * Must be entered by this Faculty
            * and belong to this Faculty's department.
            */

            return (
              Number(
                facultyId
              ) ===
                Number(user.id) &&
              Number(
                courseDepartmentId
              ) ===
                Number(
                  user.departmentId
                )
            );
          }
        );
    }

    /*
    |--------------------------------------------------------------------------
    | STUDENT
    |--------------------------------------------------------------------------
    */

    else if (
      user.role === "STUDENT"
    ) {
      const student =
        await Student.findOne({
          where: {
            userId:
              user.id,
          },

          attributes: [
            "id",
          ],
        });

      if (!student) {
        return res.status(404).json({
          message:
            "Your student profile could not be found.",
        });
      }

      scopedGrades =
        grades.filter(
          (grade) =>
            Number(
              grade.enrollment
                ?.student?.id
            ) ===
            Number(student.id)
        );
    }

    /*
    |--------------------------------------------------------------------------
    | OTHER ROLES
    |--------------------------------------------------------------------------
    */

    else {
      return res.status(403).json({
        message:
          "You do not have permission to access academic grades.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Response
    |--------------------------------------------------------------------------
    */

    const uniqueGrades = keepLatestGradePerEnrollment(scopedGrades);

    return res.status(200).json({
      grades:
        uniqueGrades,

      count:
        uniqueGrades.length,
    });
  } catch (error) {
    console.error(
      "Get grades error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve grades.",
    });
  }
}


/*
|--------------------------------------------------------------------------
| GET GRADE BY ID
|--------------------------------------------------------------------------
*/

async function getGradeById(
  req,
  res
) {
  try {
    const user =
      await requireActiveUser(
        req,
        res
      );

    if (!user) {
      return;
    }

    const grade =
      await Grade.findByPk(
        req.params.id,
        {
          include: [
            {
              model: Enrollment,
              as: "enrollment",

              include: [
                {
                  model: Student,
                  as: "student",

                  include: [
                    {
                      model: Program,
                      as: "program",

                      include: [
                        {
                          model: Department,
                          as: "department",
                        },
                      ],
                    },
                  ],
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
                      model:
                        AcademicTerm,
                      as: "academicTerm",
                    },
                  ],
                },
              ],
            },

            {
              model: User,
              as: "faculty",

              attributes: [
                "id",
                "firstName",
                "lastName",
                "email",
                "role",
                "departmentId",
              ],
            },
          ],
        }
      );

    if (!grade) {
      return res.status(404).json({
        message:
          "Grade not found.",
      });
    }

    const course =
      grade.enrollment
        ?.course;

    const student =
      grade.enrollment
        ?.student;

    /*
    |--------------------------------------------------------------------------
    | Determine student's department
    |--------------------------------------------------------------------------
    */

    const studentDepartmentId =
      student?.program
        ?.departmentId;

    /*
    |--------------------------------------------------------------------------
    | ADMIN / REGISTRAR
    |--------------------------------------------------------------------------
    */

    if (
      user.role === "ADMIN" ||
      user.role === "REGISTRAR"
    ) {
      if (grade.gradeStatus !== "APPROVED") {
        return res.status(404).json({
          message:
            "Grade not found.",
        });
      }
      return res.status(200).json({
        grade,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | DEPARTMENT HEAD
    |--------------------------------------------------------------------------
    */

    if (
      user.role ===
      "DEPARTMENT_HEAD"
    ) {
      if (
        !user.departmentId
      ) {
        return res.status(403).json({
          message:
            "Your Department Head account is not assigned to a department.",
        });
      }

      if (
        Number(
          course?.departmentId
        ) !==
          Number(
            user.departmentId
          ) &&
        Number(
          studentDepartmentId
        ) !==
          Number(
            user.departmentId
          )
      ) {
        return res.status(403).json({
          message:
            "Access denied. This grade is outside your department.",
        });
      }

      return res.status(200).json({
        grade,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | LECTURE
    |--------------------------------------------------------------------------
    */

    if (
      user.role === "LECTURE"
    ) {
      if (
        Number(
          grade.facultyId
        ) !==
        Number(user.id)
      ) {
        return res.status(403).json({
          message:
            "Access denied. This grade does not belong to you.",
        });
      }

      if (
        Number(
          course?.departmentId
        ) !==
        Number(
          user.departmentId
        )
      ) {
        return res.status(403).json({
          message:
            "Access denied. This course is outside your department.",
        });
      }

      return res.status(200).json({
        grade,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | STUDENT
    |--------------------------------------------------------------------------
    */

    if (
      user.role === "STUDENT"
    ) {
      const studentProfile =
        await Student.findOne({
          where: {
            userId:
              user.id,
          },

          attributes: [
            "id",
          ],
        });

      if (!studentProfile) {
        return res.status(404).json({
          message:
            "Your student profile could not be found.",
        });
      }

      if (
        Number(student?.id) !==
        Number(
          studentProfile.id
        )
      ) {
        return res.status(403).json({
          message:
            "Access denied.",
        });
      }

      return res.status(200).json({
        grade,
      });
    }

    return res.status(403).json({
      message:
        "You do not have permission to access this grade.",
    });
  } catch (error) {
    console.error(
      "Get grade error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve grade.",
    });
  }
}


/*
|--------------------------------------------------------------------------
| UPDATE GRADE DRAFT
|--------------------------------------------------------------------------
|
| Faculty may update:
|
| DRAFT
| RETURNED
|
| Faculty cannot directly modify:
|
| PUBLISHED
| SENT_TO_DEPARTMENT_HEAD
| APPROVED
|
| Approved grades must use GradeChangeRequest.
|
|--------------------------------------------------------------------------
*/

async function updateGrade(
  req,
  res
) {
  try {
    const faculty =
      await requireFaculty(
        req,
        res
      );

    if (!faculty) {
      return;
    }

    const grade =
      await Grade.findByPk(
        req.params.id,
        {
          include: [
            {
              model: Enrollment,
              as: "enrollment",

              include: [
                {
                  model: Student,
                  as: "student",

                  include: [
                    {
                      model: Program,
                      as: "program",

                      include: [
                        {
                          model:
                            Department,
                          as: "department",
                        },
                      ],
                    },
                  ],
                },

                {
                  model: Course,
                  as: "course",
                },

                {
                  model: CourseSection,
                  as: "courseSection",
                },
              ],
            },
          ],
        }
      );

    if (!grade) {
      return res.status(404).json({
        message:
          "Grade not found.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Ownership
    |--------------------------------------------------------------------------
    */

    if (
      Number(
        grade.facultyId
      ) !==
      Number(faculty.id)
    ) {
      return res.status(403).json({
        message:
          "Access denied. You can only modify grades entered by you.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Course department
    |--------------------------------------------------------------------------
    */

    const courseAccess =
      verifyCourseDepartment(
        grade.enrollment
          ?.course,
        faculty
      );

    if (
      !courseAccess.allowed
    ) {
      return res.status(403).json({
        message:
          courseAccess.message,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Student department
    |--------------------------------------------------------------------------
    */

    const studentDepartmentId =
      grade.enrollment
        ?.student
        ?.program
        ?.departmentId;

    const studentDepartmentAllowed = await studentBelongsToFacultyDepartmentForCourse(
      grade.enrollment,
      faculty
    );
    if (!studentDepartmentAllowed) {
      return res.status(403).json({
        message:
          studentDepartmentId
            ? "Access denied. The student is outside your department."
            : "This student's program has no department. Grade entry requires a non-cancelled course slip issued by your department for this course.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Workflow state
    |--------------------------------------------------------------------------
    */

    if (
      ![
        "DRAFT",
        "RETURNED",
      ].includes(
        grade.gradeStatus
      )
    ) {
      return res.status(409).json({
        message:
          "This grade can no longer be directly edited. Use the appropriate grade workflow.",
        gradeStatus:
          grade.gradeStatus,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Allowed fields
    |--------------------------------------------------------------------------
    */

    const assessmentMethod = Object.fromEntries(
      COURSE_ASSESSMENT_WEIGHT_FIELDS.map((field) => [field, grade.enrollment?.course?.[field]])
    );
    if (Object.values(assessmentMethod).every((value) => value === null || value === undefined)) {
      return res.status(400).json({ message: "Set this course's assessment method before entering student marks." });
    }
    const assessmentResult = normalizeAssessments({ ...req.body, ...assessmentMethod }, grade);

    if (assessmentResult.error) {
      return res.status(400).json({ message: assessmentResult.error });
    }

    /*
    |--------------------------------------------------------------------------
    | Letter grade
    |--------------------------------------------------------------------------
    */

    const normalizedLetter = assessmentResult.letterGrade;

    /*
    |--------------------------------------------------------------------------
    | Total score
    |--------------------------------------------------------------------------
    */

    const normalizedScore = assessmentResult.total;

    /*
    |--------------------------------------------------------------------------
    | Grade points
    |--------------------------------------------------------------------------
    */

    const normalizedPoints = assessmentResult.gradePoints;

    /*
    |--------------------------------------------------------------------------
    | Apply changes
    |--------------------------------------------------------------------------
    */

    grade.letterGrade =
      normalizedLetter ||
      null;

    grade.totalScore =
      normalizedScore;

    grade.midExam = assessmentResult.values.midExam;
    grade.quiz = assessmentResult.values.quiz;
    grade.finalExam = assessmentResult.values.finalExam;
    grade.labExam = assessmentResult.values.labExam;
    grade.assignment = assessmentResult.values.assignment;
    grade.midExamWeight = assessmentResult.weights.midExamWeight;
    grade.quizWeight = assessmentResult.weights.quizWeight;
    grade.finalExamWeight = assessmentResult.weights.finalExamWeight;
    grade.labExamWeight = assessmentResult.weights.labExamWeight;
    grade.assignmentWeight = assessmentResult.weights.assignmentWeight;

    grade.gradePoints =
      normalizedPoints;

    /*
    |--------------------------------------------------------------------------
    | Returned → Draft
    |--------------------------------------------------------------------------
    |
    | Once Faculty starts editing a returned grade,
    | it becomes a draft again.
    |
    */

    if (
      grade.gradeStatus ===
      "RETURNED"
    ) {
      grade.gradeStatus =
        "DRAFT";

      grade.reviewedBy =
        null;

      grade.reviewedAt =
        null;

      grade.reviewComment =
        null;

      grade.publishedAt =
        null;

      grade.sentToDepartmentHeadAt =
        null;
    }

    await grade.save();

    return res.status(200).json({
      message:
        "Grade draft updated successfully.",

      grade,

      workflow: {
        status:
          grade.gradeStatus,

        nextAction:
          "Complete assessment entry and publish the grade.",
      },
    });
  } catch (error) {
    console.error(
      "Update grade error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update grade.",
      error:
        process.env.NODE_ENV ===
        "development"
          ? error.message
          : undefined,
    });
  }
}

const COURSE_ASSESSMENT_WEIGHT_FIELDS = [
  "midExamWeight",
  "quizWeight",
  "finalExamWeight",
  "labExamWeight",
  "assignmentWeight",
];

async function getFacultyCourseForAssessment(req, res) {
  const faculty = await requireFaculty(req, res);
  if (!faculty) return null;

  const course = await Course.findByPk(req.params.courseId);
  if (!course) {
    res.status(404).json({ message: "Course not found." });
    return null;
  }

  const courseAccess = verifyCourseDepartment(course, faculty);
  if (!courseAccess.allowed) {
    res.status(403).json({ message: courseAccess.message });
    return null;
  }

  const directlyAssigned = Number(course.facultyId) === Number(faculty.id);
  const sectionAssigned = directlyAssigned ? null : await CourseSection.findOne({
    where: { courseId: course.id, facultyId: faculty.id },
    attributes: ["id"],
  });
  if (!directlyAssigned && !sectionAssigned) {
    res.status(403).json({ message: "This course is not assigned to you." });
    return null;
  }
  return { faculty, course };
}

async function getCourseAssessmentMethod(req, res) {
  try {
    const result = await getFacultyCourseForAssessment(req, res);
    if (!result) return;
    const assessmentMethod = Object.fromEntries(
      COURSE_ASSESSMENT_WEIGHT_FIELDS.map((field) => [field, result.course[field]])
    );
    return res.status(200).json({
      course: { id: result.course.id, courseCode: result.course.courseCode, courseName: result.course.courseName },
      assessmentMethod,
      configured: Object.values(assessmentMethod).some((value) => value !== null && value !== undefined),
    });
  } catch (error) {
    console.error("Get course assessment method error:", error);
    return res.status(500).json({ message: "Failed to load course assessment method." });
  }
}

async function saveCourseAssessmentMethod(req, res) {
  try {
    const result = await getFacultyCourseForAssessment(req, res);
    if (!result) return;

    const weights = Object.fromEntries(COURSE_ASSESSMENT_WEIGHT_FIELDS.map((field) => {
      const value = req.body[field];
      return [field, value === undefined || value === null || value === "" ? 0 : Number(value)];
    }));
    if (Object.values(weights).some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
      return res.status(400).json({ message: "Each assessment allocation must be between 0 and 100%." });
    }
    const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
    if (Math.abs(total - 100) > 0.01) {
      return res.status(400).json({ message: `Assessment allocations must total exactly 100%. Current total: ${total.toFixed(2)}%.` });
    }

    const existingGrades = await Grade.findAll({
      include: [{ model: Enrollment, as: "enrollment", required: true, where: { courseId: result.course.id }, attributes: ["id", "courseId"] }],
    });
    const courseWasConfigured = COURSE_ASSESSMENT_WEIGHT_FIELDS.some(
      (field) => result.course[field] !== null && result.course[field] !== undefined
    );
    const sameAsSaved = COURSE_ASSESSMENT_WEIGHT_FIELDS.every(
      (field) => Math.abs(Number(result.course[field] || 0) - weights[field]) <= 0.01
    );

    if (existingGrades.length && courseWasConfigured && !sameAsSaved) {
      return res.status(409).json({ message: "This course already has grade records. Its saved assessment method cannot be changed after grade entry begins." });
    }
    if (!courseWasConfigured && existingGrades.some((grade) => !["DRAFT", "RETURNED"].includes(grade.gradeStatus))) {
      return res.status(409).json({ message: "This course has published or approved grades. Its assessment method cannot be initialized without changing official records." });
    }

    await result.course.update(weights);
    if (!courseWasConfigured && existingGrades.length) {
      for (const grade of existingGrades) {
        const calculated = normalizeAssessments({ ...grade.get({ plain: true }), ...weights });
        if (calculated.error) throw new Error(calculated.error);
        await grade.update({
          ...calculated.values,
          ...calculated.weights,
          totalScore: calculated.total,
          letterGrade: calculated.letterGrade,
          gradePoints: calculated.gradePoints,
        });
      }
    }
    return res.status(200).json({
      message: "Course assessment method saved.",
      assessmentMethod: weights,
      configured: true,
    });
  } catch (error) {
    console.error("Save course assessment method error:", error);
    return res.status(500).json({ message: "Failed to save course assessment method." });
  }
}


/*
|--------------------------------------------------------------------------
| EXPORTS
|--------------------------------------------------------------------------
*/

module.exports = {
  createGrade,
  getAllGrades,
  getGradeById,
  updateGrade,
  getCourseAssessmentMethod,
  saveCourseAssessmentMethod,
};
