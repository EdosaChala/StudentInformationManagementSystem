const sequelize = require("../config/database");
const Student = require("../models/Student");
const User = require("../models/User");
const Department = require("../models/Department");
const Program = require("../models/Program");
const Curriculum = require("../models/Curriculum");
const AcademicTerm = require("../models/AcademicTerm");
const SemesterRegistration = require("../models/SemesterRegistration");
const CourseSlip = require("../models/CourseSlip");
const CourseSlipBatch = require("../models/CourseSlipBatch");
const CourseSlipItem = require("../models/CourseSlipItem");
const Enrollment = require("../models/Enrollment");
const Grade = require("../models/Grade");
const { Op } = require("sequelize");
const {
  buildStudentGpaHistory,
  validateStudentGpaForRegistration,
} = require("./gpaService");

function serviceError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeStudentId(value) {
  return String(value || "").trim().toUpperCase();
}

function assertTypedStudentIdMatches(student, typedStudentId) {
  if (normalizeStudentId(student?.studentId) !== normalizeStudentId(typedStudentId)) {
    throw serviceError(
      "The Student ID does not match the student profile linked to your signed-in account.",
      403
    );
  }
  return student;
}

function termSummary(term) {
  if (!term) return null;
  return {
    id: term.id,
    academicYear: term.academicYear,
    semester: term.semester,
    termStatus: term.termStatus,
    registrationStatus: term.registrationStatus,
    registrationStart: term.registrationStart,
    registrationEnd: term.registrationEnd,
    penaltyRegistrationStart: term.penaltyRegistrationStart,
    penaltyRegistrationEnd: term.penaltyRegistrationEnd,
  };
}

function studentSummary(student, cgpa = null) {
  const department = student.program?.department || student.user?.department || null;
  const fullName = [student.firstName, student.middleName, student.lastName]
    .filter(Boolean)
    .join(" ");

  return {
    id: student.id,
    studentId: student.studentId,
    firstName: student.firstName,
    middleName: student.middleName,
    lastName: student.lastName,
    fullName,
    email: student.email || student.user?.email || null,
    phone: student.phone || null,
    gender: student.gender || null,
    status: student.status,
    yearLevel: student.yearLevel,
    cgpa: cgpa == null ? null : Number(cgpa),
    program: student.program
      ? { id: student.program.id, code: student.program.code, name: student.program.name }
      : null,
    department: department
      ? { id: department.id, code: department.code, name: department.name }
      : null,
    curriculum: student.curriculum
      ? { id: student.curriculum.id, version: student.curriculum.version, name: student.curriculum.name }
      : null,
  };
}

function compareTerms(left, right) {
  const yearDiff = Number(left.academicYear) - Number(right.academicYear);
  if (yearDiff !== 0) return yearDiff;
  const order = { I: 1, II: 2 };
  return Number(order[left.semester] || 0) - Number(order[right.semester] || 0);
}

function isApprovedGrade(grade) {
  return String(grade?.gradeStatus || "").trim().toUpperCase() === "APPROVED";
}

function enrollmentMatchesSlipTerm(enrollment, slip) {
  const slipTerm = slip.batch.academicTerm;
  const sectionTerm = enrollment.courseSection?.academicTerm;
  if (sectionTerm) {
    return Number(sectionTerm.academicYear) === Number(slipTerm.academicYear) &&
      String(sectionTerm.semester || "").toUpperCase() === String(slipTerm.semester || "").toUpperCase();
  }
  return Number(enrollment.year) === Number(slip.batch.yearLevel) &&
    String(enrollment.semester || "").toUpperCase() === String(slipTerm.semester || "").toUpperCase();
}

function buildCourseProgress(slip, enrollments) {
  const batch = slip.batch;
  const term = batch.academicTerm;

  const courses = (slip.items || []).map((item) => {
    const courseEnrollments = enrollments.filter(
      (enrollment) => Number(enrollment.courseId) === Number(item.courseId)
    );
    const termEnrollments = courseEnrollments.filter((enrollment) =>
      enrollmentMatchesSlipTerm(enrollment, slip)
    );
    const approvedEnrollment =
      termEnrollments.find((enrollment) => isApprovedGrade(enrollment.grade)) ||
      courseEnrollments.find((enrollment) => isApprovedGrade(enrollment.grade));
    const grade = approvedEnrollment?.grade || null;
    return {
      courseId: item.courseId,
      courseCode: item.courseCode,
      courseName: item.courseName,
      creditHours: Number(item.creditHours || 0),
      gradeStatus: grade ? "APPROVED" : "PENDING",
      letterGrade: grade?.letterGrade || null,
      gradePoints: grade?.gradePoints == null ? null : Number(grade.gradePoints),
    };
  });
  const totalCreditHours = courses.reduce((sum, course) => sum + course.creditHours, 0);
  const gradedCourses = courses.filter((course) => course.gradeStatus === "APPROVED");
  const gradedCreditHours = gradedCourses.reduce((sum, course) => sum + course.creditHours, 0);
  const passedCourses = gradedCourses.filter(
    (course) => course.letterGrade !== "F" && Number(course.gradePoints) >= 2
  );
  const passedCreditHours = passedCourses.reduce((sum, course) => sum + course.creditHours, 0);

  return {
    source: "DEPARTMENT_HEAD_COURSE_SLIP",
    academicYear: term.academicYear,
    semester: term.semester,
    yearLevel: batch.yearLevel,
    slipStatus: slip.status,
    totalCourses: courses.length,
    gradedCourses: gradedCourses.length,
    pendingCourses: courses.length - gradedCourses.length,
    totalCreditHours,
    gradedCreditHours,
    passedCourses: passedCourses.length,
    passedCreditHours,
    allGradesApproved: courses.length > 0 && gradedCourses.length === courses.length,
    courses,
  };
}

async function getPreviousTermCourseProgress(student, targetTerm) {
  if (!targetTerm) {
    return { status: "NO_CURRENT_TERM", message: "There is no current academic term to compare with.", courses: [] };
  }

  const slips = await CourseSlip.findAll({
    where: { studentId: student.id },
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        required: true,
        where: { status: { [Op.ne]: "CANCELLED" } },
        include: [{ model: AcademicTerm, as: "academicTerm", required: true }],
      },
      { model: CourseSlipItem, as: "items", required: true },
    ],
  });
  const previousSlips = slips
    .filter((slip) => compareTerms(slip.batch.academicTerm, targetTerm) < 0)
    .sort((a, b) => {
      const termOrder = compareTerms(a.batch.academicTerm, b.batch.academicTerm);
      return termOrder || new Date(b.generatedAt) - new Date(a.generatedAt);
    });
  const slip = previousSlips[0];

  if (!slip) {
    return {
      status: "NO_PREVIOUS_SLIP",
      message: "No course slip from a completed earlier semester was found. Ask your Department Head or Registrar to confirm your course history before relying on this summary.",
      courses: [],
    };
  }

  const courseIds = [...new Set((slip.items || []).map((item) => Number(item.courseId)))];
  const enrollments = await Enrollment.findAll({
    where: {
      studentId: student.id,
      courseId: { [Op.in]: courseIds },
      status: { [Op.in]: ["ENROLLED", "COMPLETED"] },
    },
    include: [
      { model: Grade, as: "grade", required: false },
      {
        association: "courseSection",
        required: false,
        include: [{ association: "academicTerm", required: false }],
      },
    ],
  });
  const progress = buildCourseProgress(slip, enrollments);
  return {
    status: progress.allGradesApproved ? "ALL_GRADES_APPROVED" : "GRADES_PENDING",
    ...progress,
  };
}

async function getSignedInStudent(userId, typedStudentId, transaction = null) {
  if (!userId) {
    throw serviceError("Authenticated student account was not found.", 401);
  }

  const requestedId = normalizeStudentId(typedStudentId);
  if (!requestedId) {
    throw serviceError("Enter the Student ID issued to you during Freshman registration.");
  }

  const include = [
    {
      model: User,
      as: "user",
      attributes: ["id", "email", "departmentId", "isActive"],
      include: [
        {
          model: Department,
          as: "department",
          attributes: ["id", "code", "name"],
          required: false,
        },
      ],
      required: false,
    },
    {
      model: Program,
      as: "program",
      attributes: ["id", "code", "name", "departmentId"],
      include: [
        {
          model: Department,
          as: "department",
          attributes: ["id", "code", "name"],
          required: false,
        },
      ],
      required: false,
    },
    {
      model: Curriculum,
      as: "curriculum",
      attributes: ["id", "version", "name"],
      required: false,
    },
  ];
  let student = await Student.findOne({
    where: { userId },
    include,
    transaction,
  });

  if (!student) {
    const account = await User.findByPk(userId, {
      attributes: ["id", "email", "isActive"],
      transaction,
    });
    if (account?.email) {
      student = await Student.findOne({
        where: {
          userId: null,
          studentId: requestedId,
          email: { [Op.iLike]: account.email.trim() },
        },
        include,
        transaction,
      });
    }
  }

  if (!student) {
    throw serviceError(
      "No Student profile matching this account and Student ID was found. Ask the Registrar to link your Student profile to your SIMS account and verify that the email addresses match.",
      404
    );
  }

  assertTypedStudentIdMatches(student, requestedId);

  if (student.status !== "ACTIVE") {
    throw serviceError("Only active students can register for an academic term.", 403);
  }

  return student;
}

async function getCurrentRegistrationTerm(transaction = null) {
  return AcademicTerm.findOne({
    where: { isCurrent: true },
    transaction,
  });
}

function validateRegistrationWindow(term) {
  if (!term) {
    throw serviceError("No current academic term is available.");
  }
  if (term.termStatus && term.termStatus !== "ACTIVE") {
    throw serviceError("The current academic term is not active.");
  }
  if (term.registrationStatus !== "OPEN") {
    const penaltyStart = term.penaltyRegistrationStart ? new Date(term.penaltyRegistrationStart) : null;
    const penaltyEnd = term.penaltyRegistrationEnd ? new Date(term.penaltyRegistrationEnd) : null;
    const now = new Date();
    if (penaltyEnd && now > penaltyEnd) {
      throw serviceError(`Registration closed. The penalty-registration period ended on ${term.penaltyRegistrationEnd}.`);
    }
    if (penaltyStart && now < penaltyStart) {
      throw serviceError(`Registration is closed until the penalty-registration period starts on ${term.penaltyRegistrationStart}.`);
    }
    if (penaltyStart && penaltyEnd && now >= penaltyStart && now <= penaltyEnd) return;
    throw serviceError("Semester registration is currently closed.");
  }

  const now = new Date();
  if (term.registrationStart && now < new Date(term.registrationStart)) {
    throw serviceError("Semester registration has not started yet.");
  }
  if (term.registrationEnd && now > new Date(term.registrationEnd)) {
    throw serviceError("The semester registration period has ended.");
  }
}

async function lookupOwnSemesterRegistration(userId, typedStudentId) {
  const student = await getSignedInStudent(userId, typedStudentId);
  const term = await getCurrentRegistrationTerm();
  const courseProgress = await getPreviousTermCourseProgress(student, term);
  const gpaHistory = await buildStudentGpaHistory(student.id, null, { approvedOnly: true });
  const registration = term
    ? await SemesterRegistration.findOne({
        where: {
          studentId: student.id,
          academicTermId: term.id,
          status: "REGISTERED",
        },
      })
    : null;

  return {
    student: studentSummary(student, gpaHistory.cumulativeGpa),
    term: termSummary(term),
    courseProgress,
    registration: registration
      ? {
          id: registration.id,
          studentId: registration.studentId,
          academicTermId: registration.academicTermId,
          status: registration.status,
          registeredAt: registration.registeredAt,
        }
      : null,
  };
}

async function registerOwnStudentForCurrentTerm(userId, typedStudentId) {
  const transaction = await sequelize.transaction();
  try {
    const student = await getSignedInStudent(userId, typedStudentId, transaction);
    const term = await getCurrentRegistrationTerm(transaction);
    if (!term) {
      throw serviceError("No current academic term is available.");
    }

    const existing = await SemesterRegistration.findOne({
      where: {
        studentId: student.id,
        academicTermId: term.id,
        status: "REGISTERED",
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (existing) {
      await transaction.commit();
      return {
        student: studentSummary(student),
        term: termSummary(term),
        registration: {
          id: existing.id,
          studentId: existing.studentId,
          academicTermId: existing.academicTermId,
          status: existing.status,
          registeredAt: existing.registeredAt,
        },
        alreadyRegistered: true,
      };
    }

    validateRegistrationWindow(term);

    const yearLevel = Number(student.yearLevel);
    if (!Number.isInteger(yearLevel) || yearLevel < 1 || yearLevel > 10) {
      throw serviceError("Your year of study is not assigned. Contact the Registrar before registering.");
    }

    await validateStudentGpaForRegistration(student, term, transaction);

    const registration = await SemesterRegistration.create(
      {
        studentId: student.id,
        academicTermId: term.id,
        status: "REGISTERED",
        registeredAt: new Date(),
      },
      { transaction }
    );

    await transaction.commit();

    return {
      student: studentSummary(student),
      term: termSummary(term),
      registration: {
        id: registration.id,
        studentId: registration.studentId,
        academicTermId: registration.academicTermId,
        status: registration.status,
        registeredAt: registration.registeredAt,
      },
      alreadyRegistered: false,
    };
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    if (error.name === "SequelizeUniqueConstraintError") {
      error.statusCode = 409;
      error.message = "You are already registered for this academic term.";
    }
    throw error;
  }
}

async function assertStudentSemesterRegistered(studentId, academicTermId, transaction = null) {
  const registration = await SemesterRegistration.findOne({
    where: {
      studentId: Number(studentId),
      academicTermId: Number(academicTermId),
      status: "REGISTERED",
    },
    transaction,
  });

  if (!registration) {
    throw serviceError(
      "Register for this semester using your Student ID before registering individual courses.",
      403
    );
  }

  return registration;
}

module.exports = {
  normalizeStudentId,
  assertTypedStudentIdMatches,
  buildCourseProgress,
  getPreviousTermCourseProgress,
  getSignedInStudent,
  studentSummary,
  lookupOwnSemesterRegistration,
  registerOwnStudentForCurrentTerm,
  assertStudentSemesterRegistered,
};
