const assert = require("assert");
const {
  minimumFreshmanGpa,
  compareTerms,
  isFailed,
  isPassed,
  buildFreshmanCourseRows,
  validateManualDepartmentAssignment,
} = require("../services/freshmanProgressionService");

assert.strictEqual(minimumFreshmanGpa("MALE"), 2.0);
assert.strictEqual(minimumFreshmanGpa("FEMALE"), 1.75);

assert.ok(compareTerms(
  { academicYear: "2025/2026", semester: "II" },
  { academicYear: "2025/2026", semester: "Summer" }
) < 0);
assert.ok(compareTerms(
  { academicYear: "2025/2026", semester: "II" },
  { academicYear: "2026/2027", semester: "I" }
) < 0);

const makeEnrollment = (id, courseId, semester, gradePoints, letterGrade) => ({
  id,
  courseId,
  status: "REGISTERED",
  createdAt: new Date(`2025-0${semester === "I" ? "1" : "8"}-01T00:00:00Z`),
  course: {
    id: courseId,
    courseCode: `C${courseId}`,
    courseName: `Course ${courseId}`,
    creditHours: 3,
  },
  grade: {
    id: id + 100,
    gradeStatus: "APPROVED",
    gradePoints,
    letterGrade,
  },
  courseSection: {
    academicTermId: semester === "I" ? 11 : 12,
    academicTerm: {
      id: semester === "I" ? 11 : 12,
      academicYear: "2025/2026",
      semester,
    },
  },
});

const result = buildFreshmanCourseRows([
  makeEnrollment(1, 10, "I", 0, "F"),
  { ...makeEnrollment(4, 10, "I", 0, "F"), grade: null },
  makeEnrollment(2, 10, "II", 3, "B"),
  makeEnrollment(3, 11, "I", 0, "F"),
], {
  academicYear: "2025/2026",
  slips: [],
});

assert.strictEqual(result.courses.length, 2, "a course attempted in both semesters counts once");
assert.strictEqual(result.allRequiredAttemptsApproved, true, "an ungraded duplicate must not mask an approved grade for the same course and semester");
const semesterOneResult = buildFreshmanCourseRows([
  makeEnrollment(1, 10, "I", 0, "F"),
  { ...makeEnrollment(4, 10, "I", 0, "F"), grade: null },
  makeEnrollment(2, 10, "II", 3, "B"),
  makeEnrollment(3, 11, "I", 0, "F"),
], {
  academicYear: "2025/2026",
  slips: [],
}, ["I"]);
assert.strictEqual(semesterOneResult.semesterSet.has("I"), true);
assert.strictEqual(semesterOneResult.semesterSet.has("II"), false);
assert.strictEqual(semesterOneResult.enrollmentsInCohort.length, 3, "Semester I qualification must ignore Semester II enrollment rows");
assert.strictEqual(semesterOneResult.allRequiredAttemptsApproved, true);
const sectionlessCourse = {
  id: 20,
  courseId: 20,
  semester: "Semester I",
  year: 1,
  status: "COMPLETED",
  grade: { gradeStatus: "APPROVED", gradePoints: 3, letterGrade: "B", totalScore: 75 },
  course: { id: 20, courseCode: "C20", courseName: "Sectionless course", creditHours: 3 },
  courseSection: null,
};
const courseSlip = {
  batch: { yearLevel: 1, academicTerm: { id: 11, academicYear: "2025/2026", semester: "I" } },
  items: [{ courseId: 20, courseCode: "C20", courseName: "Sectionless course", creditHours: 3 }],
};
const sectionlessResult = buildFreshmanCourseRows([sectionlessCourse], {
  academicYear: "2025/2026",
  slips: [courseSlip],
}, ["I"]);
assert.strictEqual(sectionlessResult.allRequiredAttemptsApproved, true, "approved grades should be matched to Semester I via the student's course slip when section linkage is absent");
assert.strictEqual(sectionlessResult.courses[0].grade.letterGrade, "B");
const legacyAcademicYearCourse = {
  ...sectionlessCourse,
  id: 21,
  courseId: 21,
  year: 2026,
  course: { ...sectionlessCourse.course, id: 21 },
};
const legacyAcademicYearSlip = {
  batch: { yearLevel: 1, academicTerm: { id: 21, academicYear: 2026, semester: "I" } },
  items: [{ courseId: 21, courseCode: "C21", courseName: "Legacy year field course", creditHours: 3 }],
};
const legacyYearResult = buildFreshmanCourseRows([legacyAcademicYearCourse], {
  academicYear: 2026,
  slips: [legacyAcademicYearSlip],
}, ["I"]);
assert.strictEqual(legacyYearResult.enrollmentsInCohort.length, 1, "a legacy enrollment year containing the academic year must still map to its Year 1 course slip");
assert.strictEqual(legacyYearResult.allRequiredAttemptsApproved, true, "a matching approved legacy-year course must satisfy its Semester I slip item");
const failedCourses = result.courses.filter((course) => isFailed(course.grade));
assert.deepStrictEqual(failedCourses.map((course) => course.courseId), [11]);
assert.strictEqual(isPassed(result.courses.find((course) => course.courseId === 10).grade), true);
assert.strictEqual(isFailed({ gradeStatus: "PENDING", gradePoints: 0, letterGrade: "F" }), false);

const manualAssignmentPolicy = {
  progression: { academicallyEligible: true, cohortAcademicYear: "2026" },
  departmentId: 4,
  departments: [{ id: 4 }],
  capacity: 2,
  otherAllocatedCount: 1,
  studentProgramId: null,
};
assert.doesNotThrow(() => validateManualDepartmentAssignment(manualAssignmentPolicy));
assert.throws(
  () => validateManualDepartmentAssignment({ ...manualAssignmentPolicy, otherAllocatedCount: 2 }),
  /no remaining capacity/
);
assert.throws(
  () => validateManualDepartmentAssignment({ ...manualAssignmentPolicy, progression: { academicallyEligible: false, cohortAcademicYear: "2026" } }),
  /Only academically qualified/
);
assert.throws(
  () => validateManualDepartmentAssignment({ ...manualAssignmentPolicy, studentProgramId: 12 }),
  /final program placement/
);

console.log("Freshman progression policy tests passed.");
