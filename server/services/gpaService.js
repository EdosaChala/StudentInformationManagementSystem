const { Op } = require("sequelize");
const {
  Student,
  Enrollment,
  Grade,
  Course,
  CourseSection,
  AcademicTerm,
  CourseSlip,
  CourseSlipBatch,
  CourseSlipItem,
  GpaRecord,
  User,
  Program,
  Department,
  College,
} = require("../models");

const GPA_THRESHOLDS = {
  MALE: 2.0,
  FEMALE: 1.75,
  OTHER: 1.75,
};

function getMinimumGpaForGender(gender) {
  const normalizedGender = String(gender || "OTHER").trim().toUpperCase();
  return GPA_THRESHOLDS[normalizedGender] ?? GPA_THRESHOLDS.OTHER;
}

function checkGpaEligibility(gender, cumulativeGpa) {
  const minimumGpa = getMinimumGpaForGender(gender);
  const actualGpa = Number(cumulativeGpa);
  return {
    allowed: Number.isFinite(actualGpa) && actualGpa >= minimumGpa,
    minimumGpa,
    cumulativeGpa: actualGpa,
  };
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

function creditForCourse(course) {
  return Number(course?.creditHours ?? course?.credits ?? 0) || 0;
}

function pointForGrade(grade) {
  if (grade?.gradePoints === null || grade?.gradePoints === undefined) {
    return null;
  }
  return Number(grade.gradePoints);
}

function semesterOrder(value) {
  const semester = String(value || "").trim().toUpperCase();
  if (["I", "1", "SEMESTER_I", "SEMESTER 1"].includes(semester)) return 1;
  if (["II", "2", "SEMESTER_II", "SEMESTER 2"].includes(semester)) return 2;
  if (["III", "3", "SUMMER"].includes(semester)) return 3;
  const numeric = Number(semester);
  return Number.isFinite(numeric) ? numeric : 99;
}

function isTermBefore(leftTerm, rightTerm) {
  const leftYear = Number(leftTerm?.academicYear);
  const rightYear = Number(rightTerm?.academicYear);
  if (!Number.isFinite(leftYear) || !Number.isFinite(rightYear)) return false;
  return leftYear < rightYear || (
    leftYear === rightYear &&
    semesterOrder(leftTerm.semester) < semesterOrder(rightTerm.semester)
  );
}

async function loadCourseSlipTermMap(studentId, transaction) {
  const slips = await CourseSlip.findAll({
    where: { studentId },
    attributes: ["id", "generatedAt"],
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        attributes: ["id", "yearLevel", "status"],
        required: true,
        where: { status: { [Op.ne]: "CANCELLED" } },
        include: [{
          model: AcademicTerm,
          as: "academicTerm",
          attributes: ["id", "academicYear", "semester"],
          required: true,
        }],
      },
      {
        model: CourseSlipItem,
        as: "items",
        attributes: ["courseId"],
        required: true,
      },
    ],
    transaction,
  });

  const map = new Map();
  for (const slip of slips) {
    const term = slip.batch?.academicTerm;
    if (!term) continue;
    for (const item of slip.items || []) {
      const key = `${Number(item.courseId)}|${String(term.semester).toUpperCase()}`;
      const entries = map.get(key) || [];
      entries.push({
        term,
        yearLevel: Number(slip.batch.yearLevel),
        generatedAt: new Date(slip.generatedAt || 0).getTime(),
      });
      map.set(key, entries);
    }
  }
  return map;
}

function findCourseSlipTerm(enrollment, termMap) {
  const key = `${Number(enrollment.courseId)}|${String(enrollment.semester || "").toUpperCase()}`;
  const entries = termMap.get(key) || [];
  if (entries.length === 0) return null;
  const yearLevel = Number(enrollment.year);
  const candidates = entries.some((entry) => entry.yearLevel === yearLevel)
    ? entries.filter((entry) => entry.yearLevel === yearLevel)
    : entries;
  const distinctTerms = new Map(
    candidates.map((entry) => [
      `${entry.term.academicYear}|${String(entry.term.semester).toUpperCase()}`,
      entry,
    ])
  );
  if (distinctTerms.size === 1) return [...distinctTerms.values()][0].term;

  const enrollmentDate = new Date(enrollment.enrollmentDate || 0).getTime();
  if (!Number.isFinite(enrollmentDate) || enrollmentDate <= 0) return null;
  const datedTerms = [...distinctTerms.values()].filter((entry) =>
    Number.isFinite(entry.generatedAt) && entry.generatedAt > 0
  );
  if (datedTerms.length !== distinctTerms.size) return null;
  const distances = datedTerms.map((entry) => ({
    entry,
    distance: Math.abs(entry.generatedAt - enrollmentDate),
  })).sort((left, right) => left.distance - right.distance);
  if (distances.length > 1 && distances[0].distance === distances[1].distance) return null;
  return distances[0]?.entry.term || null;
}

function findCourseSlipYearLevel(enrollment, termMap, academicTerm) {
  const storedYearLevel = Number(enrollment.year);
  if (Number.isInteger(storedYearLevel) && storedYearLevel >= 1 && storedYearLevel <= 10) {
    return storedYearLevel;
  }
  if (!academicTerm) return null;
  const key = `${Number(enrollment.courseId)}|${String(enrollment.semester || "").toUpperCase()}`;
  const yearLevels = [...new Set((termMap.get(key) || [])
    .filter((entry) => Number(entry.term?.id) === Number(academicTerm.id))
    .map((entry) => Number(entry.yearLevel))
    .filter((yearLevel) => Number.isInteger(yearLevel) && yearLevel >= 1 && yearLevel <= 10))];
  return yearLevels.length === 1 ? yearLevels[0] : null;
}

function calculateCgpaFromEnrollments(enrollments) {
  let totalCredits = 0;
  let totalQualityPoints = 0;
  let approvedCourseCount = 0;

  for (const enrollment of enrollments || []) {
    const grade = enrollment.grade;
    const gradePoints = pointForGrade(grade);
    const creditHours = creditForCourse(enrollment.course);
    if (
      grade?.gradeStatus !== "APPROVED" ||
      !Number.isFinite(gradePoints) ||
      !Number.isFinite(creditHours) ||
      creditHours <= 0
    ) {
      continue;
    }

    totalCredits += creditHours;
    totalQualityPoints += creditHours * gradePoints;
    approvedCourseCount += 1;
  }

  return {
    totalCredits: round(totalCredits),
    totalQualityPoints: round(totalQualityPoints),
    approvedCourseCount,
    cumulativeGpa: totalCredits > 0
      ? round(totalQualityPoints / totalCredits)
      : null,
  };
}

async function findGeneralCreditHours(studentId, academicTermId, transaction) {
  const slip = await CourseSlip.findOne({
    where: { studentId },
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        required: true,
        where: { academicTermId },
        attributes: ["id", "generalCreditHours", "academicTermId", "yearLevel"],
      },
    ],
    order: [["id", "DESC"]],
    transaction,
  });
  const value = Number(slip?.batch?.generalCreditHours || 0);
  return value > 0 ? value : null;
}

async function loadSemesterEnrollments(studentId, academicTermId, transaction) {
  const enrollments = await Enrollment.findAll({
    where: {
      studentId,
      status: { [Op.in]: ["ENROLLED", "COMPLETED", "WITHDRAWN"] },
    },
    include: [
      {
        model: Course,
        as: "course",
        required: true,
        attributes: ["id", "courseCode", "courseName", "creditHours", "credits"],
      },
      {
        model: CourseSection,
        as: "courseSection",
        required: false,
        include: [
          {
            model: AcademicTerm,
            as: "academicTerm",
            required: false,
            attributes: ["id", "academicYear", "semester"],
          },
        ],
      },
      {
        model: Grade,
        as: "grade",
        required: false,
        attributes: ["id", "totalScore", "letterGrade", "gradePoints", "gradeStatus", "dateAwarded"],
      },
    ],
    order: [["id", "DESC"]],
    transaction,
  });
  const courseSlipTermMap = await loadCourseSlipTermMap(studentId, transaction);
  const matchingEnrollments = enrollments.filter((enrollment) => {
    const academicTerm = enrollment.courseSection?.academicTerm ||
      findCourseSlipTerm(enrollment, courseSlipTermMap);
    return Number(academicTerm?.id) === Number(academicTermId);
  });
  // A sectionless legacy duplicate must not hide its approved, grade-bearing
  // course attempt when the GPA term report deduplicates course enrollments.
  matchingEnrollments.sort((left, right) => {
    const leftApproved = left.status !== "DROPPED" &&
      left.grade?.gradeStatus === "APPROVED" &&
      Number.isFinite(pointForGrade(left.grade));
    const rightApproved = right.status !== "DROPPED" &&
      right.grade?.gradeStatus === "APPROVED" &&
      Number.isFinite(pointForGrade(right.grade));
    return Number(rightApproved) - Number(leftApproved) || Number(right.id) - Number(left.id);
  });
  return matchingEnrollments;
}

function summarizeEnrollments(enrollments, generalCreditHours, approvedOnly = false) {
  const seenCourses = new Set();
  const uniqueEnrollments = enrollments.filter((enrollment) => {
    const key = String(enrollment.courseId || enrollment.course?.id);
    if (seenCourses.has(key)) return false;
    seenCourses.add(key);
    return true;
  });
  const courses = uniqueEnrollments.map((enrollment) => {
    const creditHours = creditForCourse(enrollment.course);
    const approvedGrade = !approvedOnly || enrollment.grade?.gradeStatus === "APPROVED"
      ? enrollment.grade
      : null;
    const gradePoints = pointForGrade(approvedGrade);
    return {
      enrollmentId: enrollment.id,
      courseId: enrollment.course?.id,
      courseCode: enrollment.course?.courseCode || "",
      courseName: enrollment.course?.courseName || "",
      creditHours,
      numberGrade: approvedGrade?.totalScore === null || approvedGrade?.totalScore === undefined
        ? null
        : Number(approvedGrade.totalScore),
      letterGrade: approvedGrade?.letterGrade || null,
      gradePoints,
      gradeStatus: approvedGrade ? "APPROVED" : null,
      qualityPoints: gradePoints === null ? null : round(creditHours * gradePoints),
      status: enrollment.status,
    };
  });
  const gradedCourses = courses.filter((course) => course.gradePoints !== null);
  const enrolledCreditHours = courses.reduce((sum, course) => sum + course.creditHours, 0);
  const totalCreditHours = Number(generalCreditHours || enrolledCreditHours);
  const totalGradePoints = gradedCourses.reduce((sum, course) => sum + course.qualityPoints, 0);
  const semesterGpa = totalCreditHours > 0 ? round(totalGradePoints / totalCreditHours) : 0;
  return {
    courses,
    gradedCourseCount: gradedCourses.length,
    totalCourseCount: courses.length,
    enrolledCreditHours: round(enrolledCreditHours),
    totalCreditHours: round(totalCreditHours),
    totalGradePoints: round(totalGradePoints),
    semesterGpa,
    generalCreditHoursSource: generalCreditHours ? round(generalCreditHours) : null,
  };
}

async function getPreviousAcademicTerm(academicTerm, transaction) {
  if (!academicTerm) return null;
  const previousWhere = academicTerm.semester === "II"
    ? { academicYear: academicTerm.academicYear, semester: "I" }
    : { academicYear: academicTerm.academicYear - 1, semester: "II" };
  return AcademicTerm.findOne({ where: previousWhere, transaction });
}

async function getCumulativeBeforeTerm(studentId, academicTerm, transaction) {
  const records = await GpaRecord.findAll({
    where: { studentId },
    include: [{ model: AcademicTerm, as: "academicTerm", required: true }],
    transaction,
  });
  return records
    .filter((record) => {
      const term = record.academicTerm;
      return term.academicYear < academicTerm.academicYear ||
        (term.academicYear === academicTerm.academicYear && term.semester === "I" && academicTerm.semester === "II");
    })
    .reduce((summary, record) => ({
      creditHours: summary.creditHours + Number(record.totalCreditHours || 0),
      gradePoints: summary.gradePoints + Number(record.totalGradePoints || 0),
    }), { creditHours: 0, gradePoints: 0 });
}

async function buildGpaDetail(studentId, academicTermId, transaction, options = {}) {
  const [student, academicTerm] = await Promise.all([
    Student.findByPk(studentId, {
      include: [
        { model: User, as: "user", attributes: ["id", "firstName", "lastName", "email"], required: false },
        { model: Program, as: "program", include: [{ model: Department, as: "department", required: false }], required: false },
      ],
      transaction,
    }),
    AcademicTerm.findByPk(academicTermId, { transaction }),
  ]);
  if (!student) throw new Error("Student not found.");
  if (!academicTerm) throw new Error("Academic term not found.");
  const generalCreditHours = await findGeneralCreditHours(studentId, academicTermId, transaction);
  const enrollments = await loadSemesterEnrollments(studentId, academicTermId, transaction);
  const summary = summarizeEnrollments(enrollments, generalCreditHours, options.approvedOnly);
  const previous = await getCumulativeBeforeTerm(studentId, academicTerm, transaction);
  const cumulativeCreditHours = previous.creditHours + summary.totalCreditHours;
  const cumulativeGradePoints = previous.gradePoints + summary.totalGradePoints;
  const cumulativeGpa = cumulativeCreditHours > 0 ? round(cumulativeGradePoints / cumulativeCreditHours) : 0;
  const existing = await GpaRecord.findOne({ where: { studentId, academicTermId }, transaction });
  return {
    student: {
      id: student.id,
      studentId: student.studentId,
      firstName: student.firstName,
      middleName: student.middleName,
      lastName: student.lastName,
      gender: student.gender,
      program: student.program,
    },
    academicTerm,
    ...summary,
    previousCreditHours: round(previous.creditHours),
    previousGradePoints: round(previous.gradePoints),
    cumulativeCreditHours: round(cumulativeCreditHours),
    cumulativeGradePoints: round(cumulativeGradePoints),
    cumulativeGpa,
    record: existing,
  };
}

async function buildStudentGpaHistory(studentId, transaction, options = {}) {
  const student = await Student.findByPk(studentId, {
    include: [
      { model: User, as: "user", attributes: ["id", "firstName", "lastName"], required: false },
      {
        model: Program,
        as: "program",
        include: [{
          model: Department,
          as: "department",
          required: false,
          include: [{ model: College, as: "college", required: false }],
        }],
        required: false,
      },
    ],
    transaction,
  });
  if (!student) throw new Error("Student not found.");

  const enrollments = await Enrollment.findAll({
    where: {
      studentId,
      status: { [Op.in]: ["ENROLLED", "COMPLETED", "WITHDRAWN", "DROPPED"] },
    },
    include: [
      {
        model: Course,
        as: "course",
        required: false,
        attributes: ["id", "courseCode", "courseName", "creditHours", "credits"],
      },
      {
        model: CourseSection,
        as: "courseSection",
        required: false,
        attributes: ["id", "academicTermId"],
        include: [{
          model: AcademicTerm,
          as: "academicTerm",
          required: false,
          attributes: ["id", "academicYear", "semester"],
        }],
      },
      {
        model: Grade,
        as: "grade",
        required: false,
        attributes: ["id", "totalScore", "letterGrade", "gradePoints", "gradeStatus", "dateAwarded"],
      },
    ],
    order: [["enrollmentDate", "DESC"], ["id", "DESC"]],
    transaction,
  });
  const courseSlipTermMap = await loadCourseSlipTermMap(studentId, transaction);
  // Legacy data can contain more than one enrollment for the same course and
  // term. Since the query is newest-first, an ungraded duplicate could mask an
  // older Department-Head-approved grade. Prefer an approved, countable row
  // before the course-term deduplication below.
  enrollments.sort((left, right) => {
    const leftApproved = left.status !== "DROPPED" &&
      left.grade?.gradeStatus === "APPROVED" &&
      Number.isFinite(pointForGrade(left.grade));
    const rightApproved = right.status !== "DROPPED" &&
      right.grade?.gradeStatus === "APPROVED" &&
      Number.isFinite(pointForGrade(right.grade));
    return Number(rightApproved) - Number(leftApproved);
  });
  const termMap = new Map();
  const unassignedCourses = [];
  const seenCourseTerms = new Set();

  for (const enrollment of enrollments) {
    const academicTerm = enrollment.courseSection?.academicTerm ||
      findCourseSlipTerm(enrollment, courseSlipTermMap);
    const yearLevel = findCourseSlipYearLevel(enrollment, courseSlipTermMap, academicTerm);
    const course = enrollment.course;
    const courseTermKey = academicTerm
      ? `${academicTerm.id}:${enrollment.courseId}`
      : `unassigned:${enrollment.semester}:${enrollment.year}:${enrollment.courseId}`;
    if (seenCourseTerms.has(courseTermKey)) continue;
    seenCourseTerms.add(courseTermKey);
    // Never include unapproved marks/statuses in GPA history payloads exposed
    // to Admin/Registrar. They remain available to the Department Head review flow.
    const grade = !options.approvedOnly || enrollment.grade?.gradeStatus === "APPROVED"
      ? enrollment.grade
      : null;
    const creditHours = creditForCourse(course);
    const gradePoints = pointForGrade(grade);
    const approved = enrollment.status !== "DROPPED" &&
      grade?.gradeStatus === "APPROVED" &&
      Number.isFinite(gradePoints) && creditHours > 0;
    const courseRecord = {
      enrollmentId: enrollment.id,
      courseId: enrollment.courseId,
      courseCode: course?.courseCode || "",
      courseName: course?.courseName || "Course information unavailable",
      creditHours,
      numberGrade: grade?.totalScore === null || grade?.totalScore === undefined ? null : Number(grade.totalScore),
      letterGrade: grade?.letterGrade || null,
      gradePoints,
      gradeStatus: grade?.gradeStatus || null,
      enrollmentStatus: enrollment.status,
      countedInGpa: approved,
      qualityPoints: approved ? round(creditHours * gradePoints) : null,
    };

    if (!academicTerm) {
      unassignedCourses.push({ ...courseRecord, semester: enrollment.semester, yearLevel });
      continue;
    }
    const key = String(academicTerm.id);
    const termEntry = termMap.get(key) || {
      academicTerm: {
        id: academicTerm.id,
        academicYear: academicTerm.academicYear,
        semester: academicTerm.semester,
      },
      courses: [],
      approvedCreditHours: 0,
      qualityPoints: 0,
      approvedCourseCount: 0,
    };
    courseRecord.yearLevel = yearLevel;
    termEntry.courses.push(courseRecord);
    if (approved) {
      termEntry.approvedCreditHours += creditHours;
      termEntry.qualityPoints += creditHours * gradePoints;
      termEntry.approvedCourseCount += 1;
    }
    termMap.set(key, termEntry);
  }

  const orderedTerms = [...termMap.values()].sort((left, right) => {
    const a = left.academicTerm;
    const b = right.academicTerm;
    if (Number(a.academicYear) !== Number(b.academicYear)) {
      return Number(a.academicYear) - Number(b.academicYear);
    }
    return semesterOrder(a.semester) - semesterOrder(b.semester);
  });
  let cumulativeCreditHours = 0;
  let cumulativeQualityPoints = 0;
  const terms = orderedTerms.map((term) => {
    cumulativeCreditHours += term.approvedCreditHours;
    cumulativeQualityPoints += term.qualityPoints;
    return {
      academicTerm: term.academicTerm,
      courses: term.courses,
      totalCourseCount: term.courses.length,
      approvedCourseCount: term.approvedCourseCount,
      approvedCreditHours: round(term.approvedCreditHours),
      totalGradePoints: round(term.qualityPoints),
      semesterGpa: term.approvedCreditHours > 0
        ? round(term.qualityPoints / term.approvedCreditHours)
        : null,
      cumulativeCreditHours: round(cumulativeCreditHours),
      cumulativeGpa: cumulativeCreditHours > 0
        ? round(cumulativeQualityPoints / cumulativeCreditHours)
        : null,
    };
  });
  const unassignedApprovedCourses = unassignedCourses.filter((course) => course.countedInGpa);
  const unassignedApprovedCreditHours = unassignedApprovedCourses.reduce(
    (sum, course) => sum + Number(course.creditHours || 0),
    0
  );
  if (unassignedApprovedCourses.length > 0) {
    for (const term of terms) term.cumulativeGpa = null;
  }

  return {
    student: {
      id: student.id,
      studentId: student.studentId,
      firstName: student.firstName,
      middleName: student.middleName,
      lastName: student.lastName,
      gender: student.gender,
      yearLevel: student.yearLevel,
      program: student.program,
    },
    terms,
    unassignedCourses,
    totalApprovedCreditHours: round(cumulativeCreditHours),
    totalApprovedGradePoints: round(cumulativeQualityPoints),
    cumulativeGpa: unassignedApprovedCourses.length > 0
      ? null
      : cumulativeCreditHours > 0
      ? round(cumulativeQualityPoints / cumulativeCreditHours)
      : null,
    cumulativeGpaFromIdentifiedTerms: cumulativeCreditHours > 0
      ? round(cumulativeQualityPoints / cumulativeCreditHours)
      : null,
    hasUnassignedApprovedGrades: unassignedApprovedCourses.length > 0,
    unassignedApprovedCreditHours: round(unassignedApprovedCreditHours),
    pendingGradeCount: options.approvedOnly ? 0 : enrollments.filter((enrollment) =>
      enrollment.status !== "DROPPED" && (
        enrollment.grade?.gradeStatus !== "APPROVED" ||
        pointForGrade(enrollment.grade) === null
      )
    ).length,
    gradePolicy: options.approvedOnly
      ? "Only Department-Head-approved grades are included in GPA and CGPA records."
      : "GPA and CGPA are calculated from credit-bearing grades with APPROVED status. Other recorded course grades remain visible but are not counted.",
  };
}

async function saveGpaRecord({ studentId, academicTermId, recordedBy, remarks }, transaction) {
  const detail = await buildGpaDetail(studentId, academicTermId, transaction, { approvedOnly: true });
  if (detail.gradedCourseCount === 0) {
    throw new Error("No course grades have been entered for this semester.");
  }
  const values = {
    studentId,
    academicTermId,
    totalCreditHours: detail.totalCreditHours,
    totalGradePoints: detail.totalGradePoints,
    semesterGpa: detail.semesterGpa,
    previousCreditHours: detail.previousCreditHours,
    previousGradePoints: detail.previousGradePoints,
    cumulativeCreditHours: detail.cumulativeCreditHours,
    cumulativeGradePoints: detail.cumulativeGradePoints,
    cumulativeGpa: detail.cumulativeGpa,
    generalCreditHoursSource: detail.generalCreditHoursSource,
    remarks: remarks === undefined ? detail.record?.remarks || null : remarks,
    recordedBy,
  };
  const [record] = await GpaRecord.upsert(values, {
    transaction,
    returning: true,
  });
  return { ...detail, record };
}

async function validateStudentGpaForRegistration(student, currentTerm, transaction) {
  const enrollments = await Enrollment.findAll({
    where: {
      studentId: student.id,
      status: { [Op.in]: ["ENROLLED", "COMPLETED"] },
    },
    include: [
      {
        model: Course,
        as: "course",
        required: true,
        attributes: ["id", "courseCode", "courseName", "creditHours", "credits"],
      },
      {
        model: Grade,
        as: "grade",
        required: false,
        attributes: ["id", "gradePoints", "gradeStatus"],
      },
      {
        model: CourseSection,
        as: "courseSection",
        required: false,
        attributes: ["id", "academicTermId"],
        include: [{
          model: AcademicTerm,
          as: "academicTerm",
          required: false,
          attributes: ["academicYear", "semester"],
        }],
      },
    ],
    transaction,
  });
  const courseSlipTermMap = await loadCourseSlipTermMap(student.id, transaction);
  const priorEnrollments = [];
  let missingTermCount = 0;
  for (const enrollment of enrollments) {
    const enrollmentTerm = enrollment.courseSection?.academicTerm ||
      findCourseSlipTerm(enrollment, courseSlipTermMap);
    if (!enrollmentTerm) {
      missingTermCount += 1;
    } else if (isTermBefore(enrollmentTerm, currentTerm)) {
      priorEnrollments.push(enrollment);
    }
  }

  if (missingTermCount > 0) {
    const error = new Error(
      `CGPA cannot be verified because ${missingTermCount} course enrollment(s) have no identifiable academic term. Correct their course-section or course-slip assignment first.`
    );
    error.statusCode = 400;
    throw error;
  }

  if (priorEnrollments.length === 0) {
    return { allowed: true, skipped: true, cumulativeGpa: null };
  }

  // Some older records contain a second enrollment row for the same course
  // and academic term (usually a sectionless legacy row).  The lookup page
  // already treats an approved grade-bearing row as the authoritative result,
  // but the registration validator used to count both rows.  That made the
  // page say "0 courses need an approved grade" while registration rejected
  // the same student for phantom pending courses.  Apply the same precedence
  // here: one course attempt per term, with an approved grade preferred.
  priorEnrollments.sort((left, right) => {
    const leftApproved = left.grade?.gradeStatus === "APPROVED" &&
      pointForGrade(left.grade) !== null;
    const rightApproved = right.grade?.gradeStatus === "APPROVED" &&
      pointForGrade(right.grade) !== null;
    return Number(rightApproved) - Number(leftApproved) || Number(right.id) - Number(left.id);
  });
  const seenCourseTerms = new Set();
  const uniquePriorEnrollments = priorEnrollments.filter((enrollment) => {
    const enrollmentTerm = enrollment.courseSection?.academicTerm ||
      findCourseSlipTerm(enrollment, courseSlipTermMap);
    const termKey = enrollmentTerm
      ? String(enrollmentTerm.id || `${enrollmentTerm.academicYear}|${enrollmentTerm.semester}`)
      : `unassigned:${enrollment.year}:${enrollment.semester}`;
    const key = `${termKey}:${enrollment.courseId}`;
    if (seenCourseTerms.has(key)) return false;
    seenCourseTerms.add(key);
    return true;
  });

  const pendingCount = uniquePriorEnrollments.filter((enrollment) =>
    enrollment.grade?.gradeStatus !== "APPROVED" ||
    pointForGrade(enrollment.grade) === null
  ).length;
  if (pendingCount > 0) {
    const error = new Error(
      `Registration is waiting for approved grades in ${pendingCount} previous course${pendingCount === 1 ? "" : "s"}; CGPA cannot be verified yet.`
    );
    error.statusCode = 400;
    throw error;
  }

  const summary = calculateCgpaFromEnrollments(uniquePriorEnrollments);
  if (summary.cumulativeGpa === null) {
    const error = new Error("CGPA validation failed: no approved, credit-bearing course grades were found before this term.");
    error.statusCode = 400;
    throw error;
  }

  const gender = String(student.gender || "OTHER").trim().toUpperCase();
  const eligibility = checkGpaEligibility(gender, summary.cumulativeGpa);
  if (!eligibility.allowed) {
    const error = new Error(
      `Registration blocked. ${gender === "MALE" ? "Male" : gender === "FEMALE" ? "Female" : "This"} student minimum CGPA is ${eligibility.minimumGpa.toFixed(2)}, but the student's cumulative GPA through the previous term is ${summary.cumulativeGpa.toFixed(2)}.`
    );
    error.statusCode = 400;
    throw error;
  }
  return {
    allowed: true,
    cumulativeGpa: summary.cumulativeGpa,
    cumulativeCredits: summary.totalCredits,
    approvedCourseCount: summary.approvedCourseCount,
    minimumGpa: eligibility.minimumGpa,
  };
}

module.exports = {
  GPA_THRESHOLDS,
  getMinimumGpaForGender,
  checkGpaEligibility,
  calculateCgpaFromEnrollments,
  buildGpaDetail,
  buildStudentGpaHistory,
  saveGpaRecord,
  validateStudentGpaForRegistration,
};
