
const sequelize = require("../config/database");

const {
  User,
  Student,
  Course,
  Enrollment,
  Grade,
  CourseSection,
  GradeChangeRequest,
} = require("../models");

const { Op } = require("sequelize");
const {
  promoteStudentToProgramDepartmentIfEligible,
} = require("../services/generalDepartmentService");

const GRADE_POINTS = {
  A: 4.0,
  "B+": 3.5,
  B: 3.0,
  "C+": 2.5,
  C: 2.0,
  D: 1.0,
  F: 0.0,
};

const ALLOWED_GRADES =
  Object.keys(GRADE_POINTS);

function facultyOrAdmin(req) {
  return req.user?.role === "LECTURE";
}

function reviewer(req) {
  return ["ADMIN", "REGISTRAR"].includes(req.user?.role);
}

function validateGrade(letterGrade) {
  return ALLOWED_GRADES.includes(
    String(letterGrade || "")
      .trim()
      .toUpperCase()
  );
}

async function isGradeLocked(
  gradeId
) {
  const [rows] =
    await sequelize.query(
      `
      SELECT
        "id",
        "isLocked",
        "lockedAt",
        "lockedBy"
      FROM "grades"
      WHERE "id" = :gradeId
      `,
      {
        replacements: {
          gradeId,
        },
      }
    );

  return (
    rows[0] || {
      id: gradeId,
      isLocked: false,
      lockedAt: null,
      lockedBy: null,
    }
  );
}

async function lockGrade(
  gradeId,
  userId,
  transaction = null
) {
  await sequelize.query(
    `
    UPDATE "grades"

    SET
      "isLocked" = TRUE,
      "lockedAt" = NOW(),
      "lockedBy" = :userId

    WHERE "id" = :gradeId
    `,
    {
      replacements: {
        userId,
        gradeId,
      },

      transaction,
    }
  );
}

function facultyName(user) {
  if (!user) {
    return null;
  }

  return (
    `${user.firstName || ""} ${user.lastName || ""}`
      .trim() ||
    user.email ||
    `User ${user.id}`
  );
}

/*
|--------------------------------------------------------------------------
| Faculty: assigned course sections and roster
|--------------------------------------------------------------------------
*/

async function getFacultyRoster(
  req,
  res
) {
  try {
    if (req.user.role !== "LECTURE") {
      return res.status(403).json({
        message:
          "Only faculty members can view the assigned grade roster.",
      });
    }

    const sections =
      await CourseSection.findAll({
        where: {
          facultyId: req.user.id,

          ...(req.query.academicTermId
            ? {
                academicTermId:
                  Number(
                    req.query
                      .academicTermId
                  ),
              }
            : {}),
        },

        order: [
          ["academicTermId", "DESC"],
          ["courseId", "ASC"],
          ["sectionCode", "ASC"],
        ],
      });

    // Some faculty assignments are course-wide and have no CourseSection.
    // Include their sectionless enrollments as virtual roster sections so
    // Grade Governance matches the faculty Grade Entry roster.
    const directlyAssignedCourses = await Course.findAll({
      where: {
        facultyId: req.user.id,
        ...(req.user.departmentId ? { departmentId: req.user.departmentId } : {}),
      },
      order: [["courseCode", "ASC"]],
    });
    const sectionCourseIds = new Set(sections.map((section) => Number(section.courseId)));
    const directOnlyCourses = directlyAssignedCourses.filter(
      (course) => !sectionCourseIds.has(Number(course.id))
    );
    for (const course of directOnlyCourses) {
      sections.push({
        id: `direct-course-${course.id}`,
        courseId: course.id,
        sectionCode: "Course-wide",
        room: null,
        isDirectCourseAssignment: true,
      });
    }

    const result = [];

    for (const section of sections) {
      const course =
        await Course.findByPk(
          section.courseId
        );

      const enrollments =
        await Enrollment.findAll({
          where: {
            ...(section.isDirectCourseAssignment
              ? {
                  courseId: section.courseId,
                }
              : {
                  courseSectionId: section.id,
                }),

            status: {
              [Op.in]: [
                "ENROLLED",
                "COMPLETED",
              ],
            },
          },

          include: [
            {
              model: Student,
              as: "student",

              attributes: [
                "id",
                "studentId",
                "firstName",
                "lastName",
                "status",
              ],
            },

            {
              model: Grade,
              as: "grade",

              required: false,

              attributes: [
                "id",
                "enrollmentId",
                "letterGrade",
                "gradePoints",
                "totalScore",
                "midExam",
                "quiz",
                "finalExam",
                "labExam",
                "assignment",
                "facultyId",
                "dateAwarded",
              ],
            },
          ],

          order: [
            ["id", "ASC"],
          ],
        });

      const students = [];

      for (const enrollment of enrollments) {
        let lock = null;

        if (enrollment.grade) {
          lock =
            await isGradeLocked(
              enrollment.grade.id
            );
        }

        students.push({
          enrollmentId:
            enrollment.id,

          student:
            enrollment.student,

          enrollmentStatus:
            enrollment.status,

          grade: enrollment.grade
            ? {
                id:
                  enrollment.grade.id,

                letterGrade:
                  enrollment.grade
                    .letterGrade,

                gradePoints:
                  enrollment.grade
                    .gradePoints,

                totalScore:
                  enrollment.grade.totalScore,

                midExam:
                  enrollment.grade.midExam,

                quiz:
                  enrollment.grade.quiz,

                finalExam:
                  enrollment.grade.finalExam,

                labExam:
                  enrollment.grade.labExam,

                assignment:
                  enrollment.grade.assignment,

                dateAwarded:
                  enrollment.grade
                    .dateAwarded,

                isLocked:
                  lock?.isLocked ||
                  false,

                lockedAt:
                  lock?.lockedAt ||
                  null,
              }
            : null,
        });
      }

      result.push({
        section: {
          id: section.id,

          sectionCode:
            section.sectionCode,

          room:
            section.room,

          dayOfWeek:
            section.dayOfWeek,

          startTime:
            section.startTime,

          endTime:
            section.endTime,

          status:
            section.status,

          capacity:
            section.capacity,

          enrolledCount:
            students.length,
        },

        course: course
          ? {
              id: course.id,

              courseCode:
                course.courseCode,

              courseName:
                course.courseName ||
                course.title ||
                course.name,

              credits:
                course.credits,

              department:
                course.department,

              assessmentMethod: {
                midExamWeight: course.midExamWeight,
                quizWeight: course.quizWeight,
                finalExamWeight: course.finalExamWeight,
                labExamWeight: course.labExamWeight,
                assignmentWeight: course.assignmentWeight,
              },
            }
          : null,

        students,
      });
    }

    return res.json({
      sections: result,
      count: result.length,
    });
  } catch (error) {
    console.error(
      "GET LECTURE ROSTER ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve faculty grade roster.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| Enter new grade
|--------------------------------------------------------------------------
*/

async function enterGrade(
  req,
  res
) {
  try {
    if (!facultyOrAdmin(req)) {
      return res.status(403).json({
        message:
          "Only faculty can enter grades. Grade submissions must follow Department Head approval.",
      });
    }

    const enrollmentId =
      Number(
        req.body.enrollmentId
      );

    const letterGrade =
      String(
        req.body.letterGrade ||
          ""
      )
        .trim()
        .toUpperCase();

    if (
      !Number.isInteger(
        enrollmentId
      ) ||
      enrollmentId <= 0
    ) {
      return res.status(400).json({
        message:
          "Valid enrollmentId is required.",
      });
    }

    if (
      !validateGrade(
        letterGrade
      )
    ) {
      return res.status(400).json({
        message:
          `Invalid letter grade. Allowed grades: ${ALLOWED_GRADES.join(", ")}.`,
      });
    }

    const enrollment =
      await Enrollment.findByPk(
        enrollmentId
      );

    if (!enrollment) {
      return res.status(404).json({
        message:
          "Enrollment not found.",
      });
    }

    if (
      !["ENROLLED", "COMPLETED"].includes(
        enrollment.status
      )
    ) {
      return res.status(400).json({
        message:
          "Only active or completed enrollments can receive grades.",
      });
    }

    if (
      !enrollment.courseSectionId
    ) {
      return res.status(400).json({
        message:
          "This enrollment is not connected to a course section.",
      });
    }

    const section =
      await CourseSection.findByPk(
        enrollment.courseSectionId
      );

    if (!section) {
      return res.status(404).json({
        message:
          "Course section not found.",
      });
    }

    if (
      req.user.role === "LECTURE" &&
      Number(section.facultyId) !==
        Number(req.user.id)
    ) {
      return res.status(403).json({
        message:
          "You can only enter grades for your assigned course sections.",
      });
    }

    const existingGrade =
      await Grade.findOne({
        where: {
          enrollmentId,
        },
      });

    if (existingGrade) {
      return res.status(409).json({
        message:
          "A grade already exists. Submit a grade change request instead of replacing it directly.",
        gradeId:
          existingGrade.id,
      });
    }

    const grade =
      await Grade.create({
        enrollmentId,

        letterGrade,

        gradePoints:
          GRADE_POINTS[
            letterGrade
          ],

        facultyId:
          section.facultyId ||
          req.user.id,

        dateAwarded:
          new Date(),
      });

    /*
    |--------------------------------------------------------------------------
    | Newly submitted grades become locked
    |--------------------------------------------------------------------------
    */

    await lockGrade(
      grade.id,
      req.user.id
    );

    return res.status(201).json({
      message:
        "Grade entered and locked successfully.",

      grade: {
        id: grade.id,

        enrollmentId:
          grade.enrollmentId,

        letterGrade:
          grade.letterGrade,

        gradePoints:
          grade.gradePoints,

        isLocked: true,
      },
    });
  } catch (error) {
    console.error(
      "ENTER GRADE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to enter grade.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| Create grade change request
|--------------------------------------------------------------------------
*/

async function createGradeChangeRequest(
  req,
  res
) {
  try {
    if (
      req.user.role !==
      "LECTURE"
    ) {
      return res.status(403).json({
        message:
          "Only faculty members can submit grade change requests.",
      });
    }

    const gradeId =
      Number(
        req.params.gradeId
      );

    const requestedLetterGrade =
      String(
        req.body
          .requestedLetterGrade ||
          ""
      )
        .trim()
        .toUpperCase();

    const reason =
      String(
        req.body.reason || ""
      ).trim();

    if (
      !Number.isInteger(
        gradeId
      ) ||
      gradeId <= 0
    ) {
      return res.status(400).json({
        message:
          "Invalid grade ID.",
      });
    }

    if (
      !validateGrade(
        requestedLetterGrade
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid requested letter grade.",
      });
    }

    if (reason.length < 5) {
      return res.status(400).json({
        message:
          "A detailed reason of at least 5 characters is required.",
      });
    }

    const grade =
      await Grade.findByPk(
        gradeId
      );

    if (!grade) {
      return res.status(404).json({
        message:
          "Grade not found.",
      });
    }

    const enrollment =
      await Enrollment.findByPk(
        grade.enrollmentId
      );

    if (!enrollment) {
      return res.status(404).json({
        message:
          "Associated enrollment not found.",
      });
    }

    if (
      !enrollment.courseSectionId
    ) {
      return res.status(400).json({
        message:
          "The enrollment does not have a course section.",
      });
    }

    const section =
      await CourseSection.findByPk(
        enrollment.courseSectionId
      );

    if (!section) {
      return res.status(404).json({
        message:
          "Course section not found.",
      });
    }

    if (
      Number(section.facultyId) !==
      Number(req.user.id)
    ) {
      return res.status(403).json({
        message:
          "You can only request changes for grades in your assigned sections.",
      });
    }

    const pendingRequest =
      await GradeChangeRequest.findOne({
        where: {
          gradeId,

          status:
            "PENDING",
        },
      });

    if (pendingRequest) {
      return res.status(409).json({
        message:
          "There is already a pending change request for this grade.",

        requestId:
          pendingRequest.id,
      });
    }

    const lock =
      await isGradeLocked(
        gradeId
      );

    const request =
      await GradeChangeRequest.create({
        gradeId,

        enrollmentId:
          enrollment.id,

        requestedBy:
          req.user.id,

        originalLetterGrade:
          grade.letterGrade,

        originalGradePoints:
          grade.gradePoints,

        requestedLetterGrade,

        requestedGradePoints:
          GRADE_POINTS[
            requestedLetterGrade
          ],

        reason,

        status:
          "PENDING",
      });

    return res.status(201).json({
      message:
        "Grade change request submitted successfully.",

      request: {
        id: request.id,

        gradeId:
          request.gradeId,

        originalLetterGrade:
          request.originalLetterGrade,

        requestedLetterGrade:
          request.requestedLetterGrade,

        status:
          request.status,

        isGradeLocked:
          lock.isLocked,
      },
    });
  } catch (error) {
    console.error(
      "CREATE GRADE CHANGE REQUEST ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to create grade change request.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| Get grade change requests
|--------------------------------------------------------------------------
*/

async function getGradeChangeRequests(
  req,
  res
) {
  try {
    if (!["LECTURE", "DEPARTMENT_HEAD", "ADMIN", "REGISTRAR"].includes(req.user?.role)) {
      return res.status(403).json({
        message: "Grade-change requests are not available for this role.",
      });
    }
    const where = {};

    if (
      req.user.role ===
      "LECTURE"
    ) {
      where.requestedBy =
        req.user.id;
    }

    if (
      req.query.status
    ) {
      where.status =
        req.query.status;
    }

    const requests =
      await GradeChangeRequest.findAll({
        where,

        include: [
          {
            model: User,
            as: "requester",

            attributes: [
              "id",
              "firstName",
              "lastName",
              "email",
              "role",
            ],
          },

          {
            model: User,
            as: "reviewer",

            required: false,

            attributes: [
              "id",
              "firstName",
              "lastName",
              "email",
              "role",
            ],
          },

          {
            model: Grade,
            as: "grade",

            include: [
              {
                model: Enrollment,
                as: "enrollment",

                include: [
                  {
                    model: Student,
                    as: "student",
                  },

                  {
                    model: Course,
                    as: "course",
                  },
                ],
              },
            ],
          },
        ],

        order: [
          ["status", "ASC"],
          ["createdAt", "DESC"],
        ],
      });

    return res.json({
      requests,
      count: requests.length,
    });
  } catch (error) {
    console.error(
      "GET GRADE CHANGE REQUESTS ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve grade change requests.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| Approve request
|--------------------------------------------------------------------------
*/

async function approveGradeChangeRequest(
  req,
  res
) {
  const transaction =
    await sequelize.transaction();

  try {
    if (!reviewer(req)) {
      await transaction.rollback();

      return res.status(403).json({
        message:
          "Only an Administrator or Registrar can approve grade changes.",
      });
    }

    const requestId =
      Number(
        req.params.id
      );

    const reviewerNote =
      String(
        req.body.reviewerNote ||
          ""
      ).trim();

    const request =
      await GradeChangeRequest.findByPk(
        requestId,
        {
          transaction,

          lock:
            transaction.LOCK.UPDATE,
        }
      );

    if (!request) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "Grade change request not found.",
      });
    }

    if (
      request.status !==
      "PENDING"
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Only pending requests can be approved.",
      });
    }

    if (
      Number(request.requestedBy) ===
      Number(req.user.id)
    ) {
      await transaction.rollback();

      return res.status(403).json({
        message:
          "A user cannot approve their own grade change request.",
      });
    }

    const grade =
      await Grade.findByPk(
        request.gradeId,
        {
          transaction,
          lock:
            transaction.LOCK.UPDATE,
        }
      );

    if (!grade) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "Associated grade no longer exists.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Apply approved grade
    |--------------------------------------------------------------------------
    */

    await grade.update(
      {
        letterGrade:
          request.requestedLetterGrade,

        gradePoints:
          request.requestedGradePoints,

        dateAwarded:
          new Date(),
      },

      {
        transaction,
      }
    );

    const approvedEnrollment = await Enrollment.findByPk(
      grade.enrollmentId,
      {
        transaction,
        lock: transaction.LOCK.UPDATE,
      }
    );

    if (approvedEnrollment) {
      const approvedStudent = await Student.findByPk(
        approvedEnrollment.studentId,
        {
          transaction,
          lock: transaction.LOCK.UPDATE,
        }
      );

      await promoteStudentToProgramDepartmentIfEligible(
        approvedStudent,
        transaction
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Lock updated grade
    |--------------------------------------------------------------------------
    */

    await lockGrade(
      grade.id,
      req.user.id,
      transaction
    );

    /*
    |--------------------------------------------------------------------------
    | Update request
    |--------------------------------------------------------------------------
    */

    await request.update(
      {
        status:
          "APPROVED",

        reviewedBy:
          req.user.id,

        reviewerNote:
          reviewerNote ||
          null,

        reviewedAt:
          new Date(),
      },

      {
        transaction,
      }
    );

    await transaction.commit();

    return res.json({
      message:
        "Grade change approved. The new grade has been applied and locked.",

      request: {
        id: request.id,

        status:
          "APPROVED",

        newLetterGrade:
          request.requestedLetterGrade,

        newGradePoints:
          request.requestedGradePoints,

        isLocked: true,
      },
    });
  } catch (error) {
    await transaction.rollback();

    console.error(
      "APPROVE GRADE CHANGE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to approve grade change.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| Reject request
|--------------------------------------------------------------------------
*/

async function rejectGradeChangeRequest(
  req,
  res
) {
  try {
    if (!reviewer(req)) {
      return res.status(403).json({
        message:
          "Only a Department Head or Admin can reject grade changes.",
      });
    }

    const requestId =
      Number(
        req.params.id
      );

    const reviewerNote =
      String(
        req.body.reviewerNote ||
          ""
      ).trim();

    const request =
      await GradeChangeRequest.findByPk(
        requestId
      );

    if (!request) {
      return res.status(404).json({
        message:
          "Grade change request not found.",
      });
    }

    if (
      request.status !==
      "PENDING"
    ) {
      return res.status(400).json({
        message:
          "Only pending requests can be rejected.",
      });
    }

    if (
      Number(request.requestedBy) ===
      Number(req.user.id)
    ) {
      return res.status(403).json({
        message:
          "A user cannot reject their own grade change request.",
      });
    }

    await request.update({
      status:
        "REJECTED",

      reviewedBy:
        req.user.id,

      reviewerNote:
        reviewerNote ||
        "Grade change request rejected.",

      reviewedAt:
        new Date(),
    });

    return res.json({
      message:
        "Grade change request rejected.",

      request,
    });
  } catch (error) {
    console.error(
      "REJECT GRADE CHANGE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to reject grade change request.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| Manual grade lock
|--------------------------------------------------------------------------
*/

async function manuallyLockGrade(
  req,
  res
) {
  try {
    if (!reviewer(req)) {
      return res.status(403).json({
        message:
          "Only a Department Head or Admin can lock grades manually.",
      });
    }

    const gradeId =
      Number(
        req.params.gradeId
      );

    if (
      !Number.isInteger(
        gradeId
      ) ||
      gradeId <= 0
    ) {
      return res.status(400).json({
        message:
          "Invalid grade ID.",
      });
    }

    const grade =
      await Grade.findByPk(
        gradeId
      );

    if (!grade) {
      return res.status(404).json({
        message:
          "Grade not found.",
      });
    }

    await lockGrade(
      gradeId,
      req.user.id
    );

    return res.json({
      message:
        "Grade locked successfully.",

      gradeId,
    });
  } catch (error) {
    console.error(
      "LOCK GRADE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to lock grade.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

module.exports = {
  getFacultyRoster,
  enterGrade,
  createGradeChangeRequest,
  getGradeChangeRequests,
  approveGradeChangeRequest,
  rejectGradeChangeRequest,
  manuallyLockGrade,
};
