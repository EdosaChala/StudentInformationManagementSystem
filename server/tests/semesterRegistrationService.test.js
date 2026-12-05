const assert = require("node:assert/strict");
const { Op } = require("sequelize");
const SemesterRegistration = require("../models/SemesterRegistration");
const Student = require("../models/Student");
const User = require("../models/User");
const {
  normalizeStudentId,
  assertTypedStudentIdMatches,
  assertStudentSemesterRegistered,
  buildCourseProgress,
  getSignedInStudent,
} = require("../services/semesterRegistrationService");

async function run() {
  assert.equal(normalizeStudentId("  mau-2026-00001 "), "MAU-2026-00001");

  const ownStudent = { id: 14, studentId: "MAU-2026-00001" };
  assert.equal(assertTypedStudentIdMatches(ownStudent, "mau-2026-00001"), ownStudent);
  assert.throws(
    () => assertTypedStudentIdMatches(ownStudent, "MAU-2026-00002"),
    (error) => error.statusCode === 403 && /does not match/.test(error.message)
  );

  const originalFindOne = SemesterRegistration.findOne;
  try {
    let query;
    SemesterRegistration.findOne = async (options) => {
      query = options;
      return null;
    };
    await assert.rejects(
      () => assertStudentSemesterRegistered(14, 8),
      (error) => error.statusCode === 403 && /register for this semester/i.test(error.message)
    );
    assert.deepEqual(query.where, {
      studentId: 14,
      academicTermId: 8,
      status: "REGISTERED",
    });

    const registration = { id: 22, studentId: 14, academicTermId: 8, status: "REGISTERED" };
    SemesterRegistration.findOne = async () => registration;
    assert.equal(await assertStudentSemesterRegistered(14, 8), registration);
  } finally {
    SemesterRegistration.findOne = originalFindOne;
  }

  const progress = buildCourseProgress(
    {
      status: "SENT",
      batch: { yearLevel: 2, academicTerm: { academicYear: 2025, semester: "II" } },
      items: [
        { courseId: 101, courseCode: "BIO201", courseName: "Biology", creditHours: "3.00" },
        { courseId: 102, courseCode: "CHM202", courseName: "Chemistry", creditHours: "4.00" },
      ],
    },
    [
      { courseId: 101, grade: { gradeStatus: "APPROVED", letterGrade: "B", gradePoints: "3.00" } },
      { courseId: 102, grade: { gradeStatus: "SENT_TO_DEPARTMENT_HEAD", letterGrade: "A", gradePoints: "4.00" } },
    ]
  );
  assert.equal(progress.totalCourses, 2);
  assert.equal(progress.gradedCourses, 1);
  assert.equal(progress.pendingCourses, 1);
  assert.equal(progress.totalCreditHours, 7);
  assert.equal(progress.gradedCreditHours, 3);
  assert.equal(progress.allGradesApproved, false);
  assert.equal(progress.courses[1].letterGrade, null);

  const originalStudentFindOne = Student.findOne;
  const originalUserFindByPk = User.findByPk;
  try {
    const lookupQueries = [];
    const matchingStudent = { id: 55, userId: null, studentId: "MAU-55", email: "student@example.edu", status: "ACTIVE" };
    Student.findOne = async (options) => {
      lookupQueries.push(options);
      return lookupQueries.length === 1 ? null : matchingStudent;
    };
    User.findByPk = async () => ({ id: 9, email: "Student@Example.edu", isActive: true });
    assert.equal(await getSignedInStudent(9, "mau-55"), matchingStudent);
    assert.equal(lookupQueries[1].where.studentId, "MAU-55");
    assert.equal(lookupQueries[1].where.userId, null);
    assert.equal(lookupQueries[1].where.email[Op.iLike], "Student@Example.edu");
  } finally {
    Student.findOne = originalStudentFindOne;
    User.findByPk = originalUserFindByPk;
  }

  console.log("Semester-registration ownership, course-gate, progress, and safe email fallback tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
