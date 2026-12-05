const assert = require("assert");
const models = require("../models");
const { buildStudentGpaHistory } = require("../services/gpaService");
const { buildStudentTranscript } = require("../controllers/transcriptController");

async function run() {
  const originalStudentFindByPk = models.Student.findByPk;
  const originalEnrollmentFindAll = models.Enrollment.findAll;
  const originalCourseSlipFindAll = models.CourseSlip.findAll;

  const term = (id, academicYear, semester) => ({ id, academicYear, semester });
  const academicTerms = {
    fall2024: term(10, 2024, "I"),
    spring2025: term(11, 2024, "II"),
    fall2025: term(12, 2025, "I"),
  };
  const enrollment = ({ id, term: academicTerm, creditHours, grade, section = true, status = "COMPLETED", courseId, year = 1 }) => ({
    id,
    courseId: courseId ?? id + 100,
    semester: academicTerm?.semester || "I",
    year,
    status,
    course: { courseCode: `C${id}`, courseName: `Course ${id}`, creditHours },
    courseSection: section && academicTerm ? { academicTerm } : null,
    grade,
  });

  try {
    models.Student.findByPk = async () => ({
      id: 7,
      studentId: "MAU-7",
      firstName: "Ada",
      middleName: "M",
      lastName: "Student",
      gender: "FEMALE",
      yearLevel: 2,
      program: { name: "Computer Science" },
    });
    models.CourseSlip.findAll = async () => [];
    const testEnrollments = [
      enrollment({ id: 1, term: academicTerms.fall2024, creditHours: 3, grade: { totalScore: 90, letterGrade: "A", gradePoints: 4, gradeStatus: "APPROVED" } }),
      enrollment({ id: 2, term: academicTerms.fall2024, creditHours: 1, grade: { totalScore: 60, letterGrade: "C", gradePoints: 2, gradeStatus: "APPROVED" } }),
      enrollment({ id: 3, term: academicTerms.spring2025, creditHours: 3, grade: { totalScore: 45, letterGrade: "C-", gradePoints: 1, gradeStatus: "APPROVED" } }),
      enrollment({ id: 4, term: academicTerms.fall2025, creditHours: 3, grade: { totalScore: 95, letterGrade: "A+", gradePoints: 4, gradeStatus: "DRAFT" } }),
      enrollment({ id: 5, term: academicTerms.fall2025, creditHours: 3, grade: null }),
      enrollment({ id: 6, term: null, creditHours: 2, grade: { totalScore: 80, letterGrade: "A-", gradePoints: 3.5, gradeStatus: "APPROVED" }, section: false }),
      enrollment({ id: 7, term: academicTerms.spring2025, creditHours: 3, grade: null, status: "DROPPED" }),
    ];
    models.Enrollment.findAll = async () => testEnrollments;

    const history = await buildStudentGpaHistory(7);
    assert.strictEqual(history.terms.length, 3);
    assert.strictEqual(history.terms[0].academicTerm.academicYear, 2024);
    assert.strictEqual(history.terms[0].semesterGpa, 3.5);
    assert.strictEqual(history.terms[0].cumulativeGpa, null);
    assert.strictEqual(history.terms[1].semesterGpa, 1);
    assert.strictEqual(history.terms[1].cumulativeGpa, null);
    assert.strictEqual(history.terms[2].semesterGpa, null);
    assert.strictEqual(history.terms[2].cumulativeGpa, null);
    assert.strictEqual(history.terms[2].courses[0].countedInGpa, false);
    assert.strictEqual(history.totalApprovedCreditHours, 7);
    assert.strictEqual(history.cumulativeGpa, null);
    assert.strictEqual(history.cumulativeGpaFromIdentifiedTerms, 2.43);
    assert.strictEqual(history.hasUnassignedApprovedGrades, true);
    assert.strictEqual(history.unassignedApprovedCreditHours, 2);
    assert.strictEqual(history.unassignedCourses.length, 1);
    assert.strictEqual(history.pendingGradeCount, 2);
    assert.strictEqual(history.terms[1].courses.some((course) => course.enrollmentStatus === "DROPPED" && !course.countedInGpa), true);

    models.Enrollment.findAll = async () => testEnrollments.filter((entry) => entry.id !== 6);
    const completeHistory = await buildStudentGpaHistory(7);
    assert.strictEqual(completeHistory.terms[0].cumulativeGpa, 3.5);
    assert.strictEqual(completeHistory.terms[1].cumulativeGpa, 2.43);
    assert.strictEqual(completeHistory.terms[2].cumulativeGpa, 2.43);
    assert.strictEqual(completeHistory.cumulativeGpa, 2.43);
    const staffHistory = await buildStudentGpaHistory(7, undefined, { approvedOnly: true });
    const pendingCourse = staffHistory.terms[2].courses[0];
    assert.strictEqual(pendingCourse.numberGrade, null);
    assert.strictEqual(pendingCourse.letterGrade, null);
    assert.strictEqual(pendingCourse.gradeStatus, null);
    assert.strictEqual(staffHistory.pendingGradeCount, 0);

    const legacyAcademicYearTerm = term(13, 2026, "I");
    models.CourseSlip.findAll = async () => [{
      generatedAt: new Date("2026-01-10T00:00:00Z"),
      batch: { status: "SENT", yearLevel: 1, academicTerm: legacyAcademicYearTerm },
      items: [{ courseId: 110 }],
    }];
    models.Enrollment.findAll = async () => [enrollment({
      id: 10,
      term: null,
      year: 2026,
      section: false,
      courseId: 110,
      creditHours: 5,
      grade: { totalScore: 43, letterGrade: "D", gradePoints: 1, gradeStatus: "APPROVED" },
    })];
    const legacyAcademicYearHistory = await buildStudentGpaHistory(7, undefined, { approvedOnly: true });
    assert.strictEqual(legacyAcademicYearHistory.terms[0].academicTerm.academicYear, 2026);
    assert.strictEqual(legacyAcademicYearHistory.terms[0].courses[0].yearLevel, 1, "legacy calendar-year value must display the course-slip year level");

    models.Enrollment.findAll = async () => [
      enrollment({ id: 9, term: academicTerms.fall2025, courseId: 104, creditHours: 3, grade: null }),
      enrollment({ id: 8, term: academicTerms.fall2025, courseId: 104, creditHours: 3, grade: { totalScore: 89, letterGrade: "A", gradePoints: 4, gradeStatus: "APPROVED" } }),
    ];
    const duplicateHistory = await buildStudentGpaHistory(7, undefined, { approvedOnly: true });
    assert.strictEqual(duplicateHistory.terms.length, 1);
    assert.strictEqual(duplicateHistory.terms[0].courses.length, 1);
    assert.strictEqual(duplicateHistory.terms[0].courses[0].numberGrade, 89);
    assert.strictEqual(duplicateHistory.terms[0].courses[0].letterGrade, "A");

    const transcriptTerm = term(20, 2026, "I");
    const transcriptCourses = [
      { courseId: 32, courseCode: "32L", courseName: "Logic and CT", creditHours: 5,
        grade: { totalScore: 43, letterGrade: "D", gradePoints: 1, gradeStatus: "APPROVED" } },
      { courseId: 45, courseCode: "45PH", courseName: "Physics", creditHours: 5,
        grade: { totalScore: 55, letterGrade: "C", gradePoints: 2, gradeStatus: "APPROVED" } },
      { courseId: 67, courseCode: "67PS", courseName: "psychology", creditHours: 6,
        grade: { totalScore: 49, letterGrade: "C-", gradePoints: 1.75, gradeStatus: "APPROVED" } },
    ];
    const duplicateTranscriptEnrollments = transcriptCourses.flatMap((course, index) => {
      const approvedAttempt = {
        id: 200 + index,
        courseId: course.courseId,
        semester: "I",
        year: 2026,
        status: "COMPLETED",
        course: { ...course, id: course.courseId, credits: course.creditHours },
        courseSection: { academicTerm: transcriptTerm },
        grade: course.grade,
      };
      const ungradedDuplicate = {
        ...approvedAttempt,
        id: 100 + index,
        year: 1,
        grade: null,
      };
      return [approvedAttempt, ungradedDuplicate];
    });
    models.CourseSlip.findAll = async () => [];
    models.Enrollment.findAll = async () => duplicateTranscriptEnrollments;

    const transcript = await buildStudentTranscript(7);
    assert.strictEqual(transcript.semesters.length, 1);
    assert.strictEqual(transcript.semesters[0].year, 2026);
    assert.strictEqual(transcript.semesters[0].courses.length, 3);
    assert.deepStrictEqual(
      transcript.transcript.map((course) => course.grade?.letterGrade),
      ["D", "C", "C-"]
    );
    assert.strictEqual(transcript.summary.totalCourses, 3);
    assert.strictEqual(transcript.summary.gradedCourses, 3);
    assert.strictEqual(transcript.summary.totalAttemptedCredits, 16);
    assert.strictEqual(transcript.summary.totalGradedCredits, 16);
    assert.strictEqual(transcript.summary.cumulativeQualityPoints, 25.5);
    assert.strictEqual(transcript.summary.cumulativeGPA, 1.59);
    assert.strictEqual(transcript.summary.totalPassedCredits, 5);

    const retakeTerm = term(21, 2027, "I");
    models.Enrollment.findAll = async () => [
      {
        id: 302,
        courseId: 32,
        semester: "I",
        year: 2,
        status: "COMPLETED",
        course: { id: 32, courseCode: "32L", courseName: "Logic and CT", credits: 5, creditHours: 5 },
        courseSection: { academicTerm: retakeTerm },
        grade: { totalScore: 70, letterGrade: "B-", gradePoints: 2.75, gradeStatus: "APPROVED" },
      },
      {
        id: 301,
        courseId: 32,
        semester: "I",
        year: 1,
        status: "COMPLETED",
        course: { id: 32, courseCode: "32L", courseName: "Logic and CT", credits: 5, creditHours: 5 },
        courseSection: { academicTerm: transcriptTerm },
        grade: { totalScore: 43, letterGrade: "D", gradePoints: 1, gradeStatus: "APPROVED" },
      },
    ];
    const retakeTranscript = await buildStudentTranscript(7);
    assert.strictEqual(retakeTranscript.semesters.length, 2, "a later-term retake remains a separate transcript attempt");
    assert.strictEqual(retakeTranscript.transcript.length, 2);
    const filteredTranscript = await buildStudentTranscript(7, { year: 2026, semester: "I" });
    assert.strictEqual(filteredTranscript.semesters.length, 1);
    assert.strictEqual(filteredTranscript.semesters[0].year, 2026, "transcript year filter uses the calendar academic year");
    console.log("Semester-by-semester GPA and cumulative history tests passed.");
  } finally {
    models.Student.findByPk = originalStudentFindByPk;
    models.Enrollment.findAll = originalEnrollmentFindAll;
    models.CourseSlip.findAll = originalCourseSlipFindAll;
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
