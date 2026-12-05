const {
  Graduation,
  Student,
  Program,
  Curriculum,
  CurriculumCourse,
  Course,
  Enrollment,
  Grade,
} = require("../models");

const {
  canChangeStatus,
  canRefreshEligibility,
} = require("../config/graduationPolicy");

const PASSING_GRADE_POINTS = 2.0;

function getCourseCredits(course) {
  const credits = Number(course?.credits);

  if (Number.isFinite(credits) && credits > 0) {
    return credits;
  }

  const creditHours = Number(course?.creditHours);

  if (Number.isFinite(creditHours) && creditHours > 0) {
    return creditHours;
  }

  return 0;
}

async function getLatestPassingGrade(enrollmentId) {
  const grades = await Grade.findAll({
    where: {
      enrollmentId,
    },
    order: [
      ["dateAwarded", "DESC"],
      ["id", "DESC"],
    ],
    raw: true,
  });

  if (!grades.length) {
    return null;
  }

  for (const grade of grades) {
    const points = Number(grade.gradePoints);

    if (Number.isFinite(points) && points >= PASSING_GRADE_POINTS) {
      return grade;
    }
  }

  return null;
}

async function calculateEligibility(studentId) {
  const student = await Student.findByPk(studentId);

  if (!student) {
    throw new Error("Student not found.");
  }

  if (!student.programId || !student.curriculumId) {
    return {
      student,
      eligible: false,
      reason:
        "Student has not been assigned to a program and curriculum.",
      program: null,
      curriculum: null,
      requiredCredits: 0,
      earnedCredits: 0,
      remainingCredits: 0,
      completionPercentage: 0,
      requiredCourses: [],
      missingCourses: [],
    };
  }

  const program = await Program.findByPk(student.programId);

  const curriculum = await Curriculum.findByPk(student.curriculumId);

  if (!program || !curriculum) {
    return {
      student,
      eligible: false,
      reason: "Program or curriculum record could not be found.",
      program,
      curriculum,
      requiredCredits: 0,
      earnedCredits: 0,
      remainingCredits: 0,
      completionPercentage: 0,
      requiredCourses: [],
      missingCourses: [],
    };
  }

  const curriculumCourses = await CurriculumCourse.findAll({
    where: {
      curriculumId: student.curriculumId,
    },
    order: [
      ["yearLevel", "ASC"],
      ["semester", "ASC"],
      ["sequenceNo", "ASC"],
      ["id", "ASC"],
    ],
    raw: true,
  });

  const courseIds = [
    ...new Set(
      curriculumCourses
        .map((item) => Number(item.courseId))
        .filter((id) => Number.isInteger(id) && id > 0)
    ),
  ];

  const courses = courseIds.length
    ? await Course.findAll({
        where: {
          id: courseIds,
        },
        raw: true,
      })
    : [];

  const courseMap = new Map(
    courses.map((course) => [Number(course.id), course])
  );

  const enrollments = await Enrollment.findAll({
    where: {
      studentId,
    },
    raw: true,
  });

  const enrollmentByCourse = new Map();

  for (const enrollment of enrollments) {
    const courseId = Number(enrollment.courseId);

    if (!courseId) {
      continue;
    }

    const existing = enrollmentByCourse.get(courseId);

    if (!existing || Number(enrollment.id) > Number(existing.id)) {
      enrollmentByCourse.set(courseId, enrollment);
    }
  }

  const requiredCourses = [];
  const missingCourses = [];

  let totalRequiredCredits = 0;
  let earnedCredits = 0;

  for (const curriculumCourse of curriculumCourses) {
    const course = courseMap.get(Number(curriculumCourse.courseId));

    if (!course) {
      continue;
    }

    const credits = getCourseCredits(course);
    const required = Boolean(curriculumCourse.isRequired);

    if (required) {
      totalRequiredCredits += credits;
    }

    const enrollment = enrollmentByCourse.get(Number(course.id));

    let passed = false;

    if (enrollment) {
      const grade = await getLatestPassingGrade(enrollment.id);

      if (grade) {
        passed = true;
      }
    }

    if (passed) {
      earnedCredits += credits;
    }

    const courseInfo = {
      curriculumCourseId: curriculumCourse.id,
      courseId: course.id,
      courseCode: course.courseCode,
      courseName: course.courseName,
      credits,
      yearLevel: curriculumCourse.yearLevel,
      semester: curriculumCourse.semester,
      courseCategory: curriculumCourse.courseCategory,
      isRequired: required,
      passed,
      status: enrollment?.status || "NOT_REGISTERED",
      enrollmentId: enrollment?.id || null,
    };

    if (required) {
      requiredCourses.push(courseInfo);

      if (!passed) {
        missingCourses.push(courseInfo);
      }
    }
  }

  const minimumGraduationCredits = Number(
    curriculum.minimumGraduationCredits || 0
  );

  const remainingCredits = Math.max(
    0,
    minimumGraduationCredits - earnedCredits
  );

  const completionPercentage =
    minimumGraduationCredits > 0
      ? Math.min(
          100,
          Number(
            ((earnedCredits / minimumGraduationCredits) * 100).toFixed(2)
          )
        )
      : 100;

  const allRequiredCoursesPassed = missingCourses.length === 0;

  const meetsMinimumCredits =
    earnedCredits >= minimumGraduationCredits;

  const eligible = allRequiredCoursesPassed && meetsMinimumCredits;

  let reason = "Student is eligible for graduation.";

  if (!allRequiredCoursesPassed) {
    reason = "One or more required courses are not completed with a passing grade.";
  } else if (!meetsMinimumCredits) {
    reason = `Student needs ${remainingCredits.toFixed(
      2
    )} more credit(s) to satisfy the minimum graduation requirement.`;
  }

  return {
    student,
    program,
    curriculum,
    eligible,
    reason,
    requiredCredits: minimumGraduationCredits,
    requiredCourseCredits: totalRequiredCredits,
    earnedCredits,
    remainingCredits,
    completionPercentage,
    requiredCourses,
    missingCourses,
  };
}

async function getStudentFromRequest(req) {
  if (!req.user?.id) {
    throw new Error("Authenticated user information is missing.");
  }

  const student = await Student.findOne({
    where: {
      userId: req.user.id,
    },
  });

  if (!student) {
    throw new Error("No student profile is linked to this account.");
  }

  return student;
}

async function getEligibility(req, res) {
  try {
    const result = await calculateEligibility(req.params.studentId);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("getEligibility error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to calculate graduation eligibility.",
    });
  }
}

async function getMyEligibility(req, res) {
  try {
    const student = await getStudentFromRequest(req);

    const result = await calculateEligibility(student.id);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("getMyEligibility error:", error);

    const status = error.message?.includes("No student profile") ? 404 : 500;

    return res.status(status).json({
      success: false,
      message:
        error.message || "Failed to calculate your graduation eligibility.",
    });
  }
}

async function applyForGraduation(req, res) {
  try {
    const student = await getStudentFromRequest(req);

    if (student.status === "GRADUATED") {
      return res.status(400).json({
        success: false,
        message: "This student is already marked as graduated.",
      });
    }

    const eligibility = await calculateEligibility(student.id);

    if (!eligibility.eligible) {
      return res.status(422).json({
        success: false,
        message: "Student is not currently eligible for graduation.",
        data: eligibility,
      });
    }

    const existing = await Graduation.findOne({
      where: {
        studentId: student.id,
      },
      order: [["id", "DESC"]],
    });

    if (existing) {
      if (
        existing.status === "APPROVED" ||
        existing.status === "COMPLETED"
      ) {
        return res.status(400).json({
          success: false,
          message: "A graduation application has already been approved/completed.",
        });
      }

      existing.status = "APPLIED";
      existing.eligible = true;
      existing.requiredCredits = eligibility.requiredCredits;
      existing.earnedCredits = eligibility.earnedCredits;
      existing.remainingCredits = eligibility.remainingCredits;
      existing.completionPercentage = eligibility.completionPercentage;
      existing.missingCourses = eligibility.missingCourses;

      await existing.save();

      return res.status(200).json({
        success: true,
        message: "Graduation application updated successfully.",
        data: existing,
      });
    }

    const graduation = await Graduation.create({
      studentId: student.id,
      curriculumId: student.curriculumId,
      applicationDate: new Date(),
      status: "APPLIED",
      eligible: true,
      requiredCredits: eligibility.requiredCredits,
      earnedCredits: eligibility.earnedCredits,
      remainingCredits: eligibility.remainingCredits,
      completionPercentage: eligibility.completionPercentage,
      missingCourses: eligibility.missingCourses,
      notes: req.body?.notes || null,
    });

    return res.status(201).json({
      success: true,
      message: "Graduation application submitted successfully.",
      data: graduation,
    });
  } catch (error) {
    console.error("applyForGraduation error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to submit graduation application.",
    });
  }
}

async function getMyApplication(req, res) {
  try {
    const student = await getStudentFromRequest(req);

    const graduation = await Graduation.findOne({
      where: {
        studentId: student.id,
      },
      order: [["id", "DESC"]],
      raw: true,
    });

    return res.status(200).json({
      success: true,
      data: graduation,
    });
  } catch (error) {
    console.error("getMyApplication error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to load graduation application.",
    });
  }
}

async function listApplications(req, res) {
  try {
    const rows = await Graduation.findAll({
      order: [
        ["status", "ASC"],
        ["applicationDate", "DESC"],
        ["id", "DESC"],
      ],
      raw: true,
    });

    const studentIds = [
      ...new Set(rows.map((row) => Number(row.studentId))),
    ];

    const curriculumIds = [
      ...new Set(rows.map((row) => Number(row.curriculumId))),
    ];

    const students = studentIds.length
      ? await Student.findAll({
          where: {
            id: studentIds,
          },
          raw: true,
        })
      : [];

    const curricula = curriculumIds.length
      ? await Curriculum.findAll({
          where: {
            id: curriculumIds,
          },
          raw: true,
        })
      : [];

    const studentMap = new Map(
      students.map((student) => [Number(student.id), student])
    );

    const curriculumMap = new Map(
      curricula.map((curriculum) => [Number(curriculum.id), curriculum])
    );

    const data = rows.map((row) => ({
      ...row,
      student: studentMap.get(Number(row.studentId)) || null,
      curriculum:
        curriculumMap.get(Number(row.curriculumId)) || null,
    }));

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("listApplications error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to load graduation applications.",
    });
  }
}

async function updateApplicationStatus(req, res) {
  try {
    const role = String(req.user?.role || "").toUpperCase();
    const { status, notes } = req.body;
    const nextStatus = String(status || "").toUpperCase();

    const graduation = await Graduation.findByPk(req.params.id);

    if (!graduation) {
      return res.status(404).json({
        success: false,
        message: "Graduation application not found.",
      });
    }

    const currentStatus = String(
      graduation.status || "APPLIED"
    ).toUpperCase();

    if (!canChangeStatus(role, currentStatus, nextStatus)) {
      return res.status(403).json({
        success: false,
        message: `${role} cannot change ${currentStatus} to ${nextStatus || "that status"}.`,
      });
    }

    if (nextStatus === "COMPLETED" && !graduation.eligible) {
      return res.status(400).json({
        success: false,
        message: "Only eligible students can be marked as completed.",
      });
    }

    graduation.status = nextStatus;

    if (typeof notes === "string") {
      graduation.notes = notes.trim() || null;
    }

    graduation.approvedBy = req.user?.id || null;
    graduation.reviewedAt = new Date();

    if (nextStatus === "COMPLETED") {
      graduation.graduatedAt = new Date();

      await Student.update(
        {
          status: "GRADUATED",
        },
        {
          where: {
            id: graduation.studentId,
          },
        }
      );
    }

    await graduation.save();

    return res.status(200).json({
      success: true,
      message: `Graduation application marked as ${nextStatus}.`,
      data: graduation,
    });
  } catch (error) {
    console.error("updateApplicationStatus error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.message || "Failed to update graduation application.",
    });
  }
}

async function refreshEligibility(req, res) {
  try {
    const role = String(req.user?.role || "").toUpperCase();

    if (!canRefreshEligibility(role)) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to refresh graduation eligibility.",
      });
    }

    const graduation = await Graduation.findByPk(req.params.id);

    if (!graduation) {
      return res.status(404).json({
        success: false,
        message: "Graduation application not found.",
      });
    }

    const eligibility = await calculateEligibility(graduation.studentId);

    graduation.eligible = eligibility.eligible;
    graduation.requiredCredits = eligibility.requiredCredits;
    graduation.earnedCredits = eligibility.earnedCredits;
    graduation.remainingCredits = eligibility.remainingCredits;
    graduation.completionPercentage = eligibility.completionPercentage;
    graduation.missingCourses = eligibility.missingCourses;

    await graduation.save();

    return res.status(200).json({
      success: true,
      message: "Graduation eligibility refreshed.",
      data: {
        application: graduation,
        eligibility,
      },
    });
  } catch (error) {
    console.error("refreshEligibility error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.message || "Failed to refresh graduation eligibility.",
    });
  }
}

module.exports = {
  getEligibility,
  getMyEligibility,
  applyForGraduation,
  getMyApplication,
  listApplications,
  updateApplicationStatus,
  refreshEligibility,
};
