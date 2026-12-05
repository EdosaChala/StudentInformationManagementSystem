const {
  Student,
} = require("../models");
const { buildStudentGpaHistory } = require("../services/gpaService");

/*
|--------------------------------------------------------------------------
| SEMESTER ORDER
|--------------------------------------------------------------------------
*/

const SEMESTER_ORDER = {
  I: 1,
  II: 2,
  III: 3,
};

/*
|--------------------------------------------------------------------------
| GET COURSE CREDITS
|--------------------------------------------------------------------------
|
| New SIMS structure uses:
|   Course.credits
|
| Older records may still use:
|   Course.creditHours
|
| Use credits first, then fall back to creditHours.
|--------------------------------------------------------------------------
*/

function getCourseCredits(course) {
  const credits = Number(course?.credits);

  if (
    Number.isFinite(credits) &&
    credits > 0
  ) {
    return credits;
  }

  const creditHours =
    Number(course?.creditHours);

  if (
    Number.isFinite(creditHours) &&
    creditHours > 0
  ) {
    return creditHours;
  }

  return 0;
}

/*
|--------------------------------------------------------------------------
| CALCULATE GPA
|--------------------------------------------------------------------------
*/

function calculateGPA(courses) {
  let totalQualityPoints = 0;
  let totalGradedCredits = 0;

  for (const course of courses) {
    /*
    |----------------------------------------------------------------------
    | No grade
    |----------------------------------------------------------------------
    */

    if (!course.grade) {
      continue;
    }

    const creditHours =
      getCourseCredits(course.course);

    const gradePoints =
      Number(course.grade.gradePoints);

    /*
    |----------------------------------------------------------------------
    | Ignore invalid academic values
    |----------------------------------------------------------------------
    */

    if (
      !Number.isFinite(creditHours) ||
      creditHours <= 0 ||
      !Number.isFinite(gradePoints)
    ) {
      continue;
    }

    totalQualityPoints +=
      creditHours * gradePoints;

    totalGradedCredits +=
      creditHours;
  }

  /*
  |--------------------------------------------------------------------------
  | No graded courses
  |--------------------------------------------------------------------------
  */

  if (
    totalGradedCredits === 0
  ) {
    return {
      qualityPoints: 0,
      gradedCredits: 0,
      gpa: 0,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | GPA calculation
  |--------------------------------------------------------------------------
  */

  const gpa =
    totalQualityPoints /
    totalGradedCredits;

  return {
    qualityPoints:
      Number(
        totalQualityPoints.toFixed(2)
      ),

    gradedCredits:
      Number(
        totalGradedCredits.toFixed(2)
      ),

    gpa:
      Number(
        gpa.toFixed(2)
      ),
  };
}

/*
|--------------------------------------------------------------------------
| LOAD STUDENT TRANSCRIPT DATA
|--------------------------------------------------------------------------
*/

function roundTranscriptValue(value) {
  return Number(Number(value || 0).toFixed(2));
}

function transcriptCourseFromHistory(course, year, semester) {
  const credits = Number(course.creditHours || 0);
  const grade = course.gradeStatus === "APPROVED"
    ? {
        letterGrade: course.letterGrade || null,
        gradePoints: course.gradePoints,
        totalScore: course.numberGrade,
        gradeStatus: course.gradeStatus,
        dateAwarded: null,
      }
    : null;

  return {
    enrollmentId: course.enrollmentId,
    year,
    semester,
    yearLevel: course.yearLevel ?? null,
    status: course.enrollmentStatus || "—",
    countedInGpa: Boolean(course.countedInGpa),
    creditHours: credits,
    course: {
      id: course.courseId,
      courseCode: course.courseCode || "",
      courseName: course.courseName || "Course information unavailable",
      credits,
      creditHours: credits,
      department: null,
      semester,
      academicYear: year,
    },
    grade,
  };
}

function summarizeTranscriptSemester(year, semester, courses) {
  const totalCredits = courses.reduce(
    (sum, item) => sum + Number(item.creditHours || 0),
    0
  );
  const gpaCourses = courses.filter((item) => item.countedInGpa && item.grade);
  const gradedCredits = gpaCourses.reduce(
    (sum, item) => sum + Number(item.creditHours || 0),
    0
  );
  const qualityPoints = gpaCourses.reduce(
    (sum, item) => sum + Number(item.creditHours || 0) * Number(item.grade.gradePoints || 0),
    0
  );

  return {
    year,
    semester,
    courses,
    totalCredits: roundTranscriptValue(totalCredits),
    gradedCredits: roundTranscriptValue(gradedCredits),
    qualityPoints: roundTranscriptValue(qualityPoints),
    semesterGPA: gradedCredits > 0
      ? roundTranscriptValue(qualityPoints / gradedCredits)
      : null,
  };
}

function buildTranscriptFromGpaHistory(student, history, filters = {}) {
  const requestedSemester = filters.semester === undefined || filters.semester === null || String(filters.semester).trim() === ""
    ? null
    : String(filters.semester).trim().toUpperCase();
  let requestedYear = null;
  if (filters.year !== undefined && filters.year !== null && String(filters.year).trim() !== "") {
    requestedYear = Number(filters.year);
    if (!Number.isInteger(requestedYear)) {
      const error = new Error("Academic year must be a valid number.");
      error.statusCode = 400;
      throw error;
    }
  }

  const semesters = history.terms
    .filter((term) => {
      const academicTerm = term.academicTerm || {};
      const yearMatches = requestedYear === null || Number(academicTerm.academicYear) === requestedYear;
      const semesterMatches = requestedSemester === null || String(academicTerm.semester || "").toUpperCase() === requestedSemester;
      return yearMatches && semesterMatches;
    })
    .map((term) => {
      const year = term.academicTerm.academicYear;
      const semester = term.academicTerm.semester;
      const courses = term.courses.map((course) => transcriptCourseFromHistory(course, year, semester));
      return summarizeTranscriptSemester(year, semester, courses);
    });

  const includedUnassigned = requestedYear === null
    ? history.unassignedCourses.filter((course) =>
        requestedSemester === null || String(course.semester || "").toUpperCase() === requestedSemester
      )
    : [];
  const unassignedBySemester = new Map();
  for (const course of includedUnassigned) {
    const semester = course.semester || "Unassigned";
    const courses = unassignedBySemester.get(semester) || [];
    courses.push(transcriptCourseFromHistory(course, "Unassigned", semester));
    unassignedBySemester.set(semester, courses);
  }
  for (const [semester, courses] of unassignedBySemester) {
    semesters.push(summarizeTranscriptSemester("Unassigned", semester, courses));
  }

  const hasUnassignedApprovedGrades = includedUnassigned.some((course) => course.countedInGpa);
  if (hasUnassignedApprovedGrades) {
    semesters.forEach((semester) => {
      semester.cumulativeGPA = null;
    });
  } else {
    let runningCredits = 0;
    let runningQualityPoints = 0;
    semesters.forEach((semester) => {
      runningCredits += Number(semester.gradedCredits || 0);
      runningQualityPoints += Number(semester.qualityPoints || 0);
      semester.cumulativeGPA = runningCredits > 0
        ? roundTranscriptValue(runningQualityPoints / runningCredits)
        : null;
    });
  }

  const transcriptCourses = semesters.flatMap((semester) => semester.courses);
  if (transcriptCourses.length === 0) {
    const error = new Error("No academic records found for this student.");
    error.statusCode = 404;
    throw error;
  }

  const gpaCourses = transcriptCourses.filter((course) => course.countedInGpa && course.grade);
  const totalGradedCredits = gpaCourses.reduce(
    (sum, course) => sum + Number(course.creditHours || 0),
    0
  );
  const cumulativeQualityPoints = gpaCourses.reduce(
    (sum, course) => sum + Number(course.creditHours || 0) * Number(course.grade.gradePoints || 0),
    0
  );

  return {
    student: {
      id: student.id,
      studentId: student.studentId,
      firstName: student.firstName,
      middleName: student.middleName || null,
      lastName: student.lastName,
      email: student.email,
      dateOfBirth: student.dateOfBirth || null,
      gender: student.gender || null,
      yearLevel: student.yearLevel || null,
      programId: student.programId || null,
      curriculumId: student.curriculumId || null,
      program: student.program || null,
      status: student.status,
    },
    summary: {
      totalCourses: transcriptCourses.length,
      gradedCourses: gpaCourses.length,
      totalAttemptedCredits: roundTranscriptValue(
        transcriptCourses.reduce((sum, course) => sum + Number(course.creditHours || 0), 0)
      ),
      totalPassedCredits: roundTranscriptValue(
        gpaCourses.reduce((sum, course) =>
          Number(course.grade.gradePoints) >= 2 ? sum + Number(course.creditHours || 0) : sum, 0
        )
      ),
      totalGradedCredits: roundTranscriptValue(totalGradedCredits),
      cumulativeQualityPoints: roundTranscriptValue(cumulativeQualityPoints),
      cumulativeGPA: hasUnassignedApprovedGrades
        ? null
        : totalGradedCredits > 0
          ? roundTranscriptValue(cumulativeQualityPoints / totalGradedCredits)
          : null,
    },
    semesters,
    transcript: transcriptCourses,
  };
}

async function buildStudentTranscript(studentId, filters = {}) {
  const student = await Student.findByPk(studentId);
  if (!student) {
    const error = new Error("Student not found.");
    error.statusCode = 404;
    throw error;
  }

  const history = await buildStudentGpaHistory(studentId, undefined, { approvedOnly: true });
  const transcriptStudent = {
    ...student.get({ plain: true }),
    gender: history.student?.gender ?? student.gender,
    yearLevel: history.student?.yearLevel ?? student.yearLevel,
    program: history.student?.program || null,
  };
  return buildTranscriptFromGpaHistory(transcriptStudent, history, filters);
}

/*
|--------------------------------------------------------------------------
| GET STUDENT TRANSCRIPT
|--------------------------------------------------------------------------
|
| GET /api/transcripts/student/:studentId
|
| Query:
|   ?semester=I
|   ?year=2026
|
|--------------------------------------------------------------------------
*/

async function getStudentTranscript(
  req,
  res
) {
  try {
    const {
      studentId,
    } = req.params;

    const {
      semester,
      year,
    } = req.query;

    const transcript =
      await buildStudentTranscript(
        studentId,
        {
          semester,
          year,
        }
      );

    return res.status(200).json(
      transcript
    );
  } catch (error) {
    console.error(
      "Get student transcript error:",
      error
    );

    const statusCode =
      Number(
        error.statusCode
      ) || 500;

    return res
      .status(statusCode)
      .json({
        message:
          statusCode === 500
            ? "Failed to generate student transcript."
            : error.message,
      });
  }
}

/*
|--------------------------------------------------------------------------
| GET MY TRANSCRIPT
|--------------------------------------------------------------------------
|
| GET /api/transcripts/me
|
|--------------------------------------------------------------------------
*/

async function getMyTranscript(
  req,
  res
) {
  try {
    if (
      !req.user ||
      !req.user.id
    ) {
      return res.status(401).json({
        message:
          "Authenticated user information is missing.",
      });
    }

    const student =
      await Student.findOne({
        where: {
          userId:
            req.user.id,
        },
      });

    if (!student) {
      return res.status(404).json({
        message:
          "Student profile is not linked to this user account.",
      });
    }

    const {
      semester,
      year,
    } = req.query;

    const transcript =
      await buildStudentTranscript(
        student.id,
        {
          semester,
          year,
        }
      );

    return res.status(200).json(
      transcript
    );
  } catch (error) {
    console.error(
      "Get my transcript error:",
      error
    );

    const statusCode =
      Number(
        error.statusCode
      ) || 500;

    return res
      .status(statusCode)
      .json({
        message:
          statusCode === 500
            ? "Failed to retrieve your transcript."
            : error.message,
      });
  }
}

/*
|--------------------------------------------------------------------------
| EXPORT CONTROLLER FUNCTIONS
|--------------------------------------------------------------------------
*/

module.exports = {
  getStudentTranscript,
  getMyTranscript,
  calculateGPA,
  buildStudentTranscript,
};
