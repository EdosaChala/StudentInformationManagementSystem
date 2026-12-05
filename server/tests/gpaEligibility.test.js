const assert = require("assert");
const {
  checkGpaEligibility,
  getMinimumGpaForGender,
  calculateCgpaFromEnrollments,
  validateStudentGpaForRegistration,
} = require("../services/gpaService");
const models = require("../models");

const cases = [
  { name: "male below threshold", gender: "MALE", gpa: 1.99, allowed: false },
  { name: "male at threshold", gender: "MALE", gpa: 2.0, allowed: true },
  { name: "male above threshold", gender: "MALE", gpa: 2.75, allowed: true },
  { name: "female below threshold", gender: "FEMALE", gpa: 1.74, allowed: false },
  { name: "female at threshold", gender: "FEMALE", gpa: 1.75, allowed: true },
  { name: "female above threshold", gender: "FEMALE", gpa: 3.2, allowed: true },
];

assert.strictEqual(getMinimumGpaForGender("MALE"), 2.0);
assert.strictEqual(getMinimumGpaForGender("FEMALE"), 1.75);
assert.strictEqual(getMinimumGpaForGender("OTHER"), 1.75);

for (const testCase of cases) {
  const result = checkGpaEligibility(testCase.gender, testCase.gpa);
  assert.strictEqual(
    result.allowed,
    testCase.allowed,
    `${testCase.name}: expected allowed=${testCase.allowed}, got ${result.allowed}`
  );
}

console.log("GPA eligibility sample tests passed:");
for (const testCase of cases) {
  const result = checkGpaEligibility(testCase.gender, testCase.gpa);
  console.log(`- ${testCase.name}: CGPA ${testCase.gpa.toFixed(2)}, minimum ${result.minimumGpa.toFixed(2)}, ${result.allowed ? "ALLOWED" : "BLOCKED"}`);
}

const weighted = calculateCgpaFromEnrollments([
  { course: { creditHours: 3 }, grade: { gradePoints: 4, gradeStatus: "APPROVED" } },
  { course: { creditHours: 1 }, grade: { gradePoints: 2, gradeStatus: "APPROVED" } },
  { course: { creditHours: 4 }, grade: { gradePoints: 0, gradeStatus: "PENDING" } },
]);
assert.strictEqual(weighted.totalCredits, 4);
assert.strictEqual(weighted.totalQualityPoints, 14);
assert.strictEqual(weighted.cumulativeGpa, 3.5);
assert.strictEqual(weighted.approvedCourseCount, 2);
assert.strictEqual(calculateCgpaFromEnrollments([]).cumulativeGpa, null);
console.log("Credit-weighted CGPA calculation tests passed.");

async function testRegistrationGate() {
  const originalEnrollmentFindAll = models.Enrollment.findAll;
  const originalCourseSlipFindAll = models.CourseSlip.findAll;
  const term = { academicYear: 2025, semester: "II" };
  const priorTerm = { academicYear: 2025, semester: "I" };
  const currentTermEnrollment = {
    status: "ENROLLED",
    course: { creditHours: 3 },
    grade: { gradePoints: 4, gradeStatus: "APPROVED" },
    courseSection: { academicTerm: term },
  };
  const enrollment = (creditHours, gradePoints, gradeStatus = "APPROVED", academicTerm = priorTerm) => ({
    status: "COMPLETED",
    course: { creditHours },
    grade: { gradePoints, gradeStatus },
    courseSection: { academicTerm },
  });

  try {
    models.CourseSlip.findAll = async () => [];
    models.Enrollment.findAll = async () => [
      enrollment(3, 2.5),
      enrollment(1, 0.5),
      currentTermEnrollment,
    ];
    const maleAtThreshold = await validateStudentGpaForRegistration(
      { id: 1, gender: "MALE" },
      term
    );
    assert.strictEqual(maleAtThreshold.allowed, true);
    assert.strictEqual(maleAtThreshold.cumulativeGpa, 2);

    models.Enrollment.findAll = async () => [enrollment(3, 1.5), enrollment(1, 2)];
    await assert.rejects(
      validateStudentGpaForRegistration({ id: 2, gender: "MALE" }, term),
      (error) => error.statusCode === 400 && error.message.includes("minimum CGPA")
    );

    models.Enrollment.findAll = async () => [enrollment(1, 4), enrollment(3, 1)];
    const femaleAtThreshold = await validateStudentGpaForRegistration(
      { id: 3, gender: "FEMALE" },
      term
    );
    assert.strictEqual(femaleAtThreshold.cumulativeGpa, 1.75);

    models.Enrollment.findAll = async () => [enrollment(3, null, "PENDING")];
    await assert.rejects(
      validateStudentGpaForRegistration({ id: 4, gender: "FEMALE" }, term),
      (error) => error.statusCode === 400 && error.message.includes("approved grades")
    );

    models.Enrollment.findAll = async () => [currentTermEnrollment];
    const firstTerm = await validateStudentGpaForRegistration(
      { id: 5, gender: "MALE" },
      term
    );
    assert.strictEqual(firstTerm.skipped, true);

    const slipBasedEnrollment = {
      status: "COMPLETED",
      courseId: 99,
      year: 2,
      semester: "I",
      enrollmentDate: new Date("2025-01-01T00:00:00Z"),
      course: { creditHours: 3 },
      grade: { gradePoints: 2.5, gradeStatus: "APPROVED" },
      courseSection: null,
    };
    const slip = (academicYear, generatedAt) => ({
      generatedAt: new Date(generatedAt),
      batch: {
        yearLevel: 2,
        academicTerm: { academicYear, semester: "I" },
      },
      items: [{ courseId: 99 }],
    });

    models.Enrollment.findAll = async () => [slipBasedEnrollment];
    models.CourseSlip.findAll = async () => [
      slip(2024, "2024-12-31T00:00:00Z"),
      slip(2026, "2026-01-01T00:00:00Z"),
    ];
    const uniquelyMappedSlip = await validateStudentGpaForRegistration(
      { id: 6, gender: "MALE" },
      term
    );
    assert.strictEqual(uniquelyMappedSlip.cumulativeGpa, 2.5);

    models.CourseSlip.findAll = async () => [
      slip(2024, "2024-12-31T00:00:00Z"),
      slip(2026, "2025-01-02T00:00:00Z"),
    ];
    await assert.rejects(
      validateStudentGpaForRegistration({ id: 7, gender: "MALE" }, term),
      (error) => error.statusCode === 400 && error.message.includes("no identifiable academic term")
    );
    console.log("Term-aware CGPA registration gate tests passed.");
  } finally {
    models.Enrollment.findAll = originalEnrollmentFindAll;
    models.CourseSlip.findAll = originalCourseSlipFindAll;
  }
}

testRegistrationGate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
