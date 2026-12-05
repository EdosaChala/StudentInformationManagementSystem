const { Op } = require("sequelize");
const {
  AcademicTerm,
  Course,
  CourseSection,
  CourseSlip,
  CourseSlipBatch,
  CourseSlipItem,
  Department,
  Enrollment,
  FreshmanDepartmentCapacity,
  FreshmanProgression,
  Grade,
  Program,
  Student,
  User,
} = require("../models");
const {
  buildStudentGpaHistory,
  getMinimumGpaForGender,
} = require("./gpaService");

const MAX_FRESHMAN_FAILED_COURSES = 2;

function compareAcademicYears(left, right) {
  return String(left ?? "").localeCompare(String(right ?? ""), "en", {
    numeric: true,
    sensitivity: "base",
  });
}

function normalizeSemester(value) {
  const semester = String(value || "").trim().toUpperCase().replace(/^SEMESTER[\s_-]*/, "");
  if (["I", "1"].includes(semester)) return "I";
  if (["II", "2"].includes(semester)) return "II";
  if (["III", "3", "SUMMER"].includes(semester)) return "III";
  return semester;
}

function compareTerms(left, right) {
  const yearOrder = compareAcademicYears(left?.academicYear, right?.academicYear);
  if (yearOrder !== 0) return yearOrder;
  const semesterRank = (semester) => {
    const value = normalizeSemester(semester);
    if (value === "I") return 1;
    if (value === "II") return 2;
    return 3;
  };
  return semesterRank(left?.semester) - semesterRank(right?.semester);
}

function minimumFreshmanGpa(gender) {
  return getMinimumGpaForGender(gender);
}

function termForEnrollment(enrollment, slips = []) {
  const sectionTerm = enrollment.courseSection?.academicTerm;
  if (sectionTerm) return sectionTerm;
  const courseId = Number(enrollment.courseId || enrollment.course?.id);
  const enrollmentSemester = normalizeSemester(enrollment.semester);
  const enrollmentYear = String(enrollment.year ?? "");
  const numericEnrollmentYear = Number(enrollment.year);
  const matchingSlips = slips.filter((slip) => {
    const term = slip.batch?.academicTerm;
    return term &&
      (slip.items || []).some((item) => Number(item.courseId) === courseId) &&
      (!enrollmentSemester || normalizeSemester(term.semester) === enrollmentSemester);
  });
  const yearLevelMatches = matchingSlips.filter((slip) =>
    Number(slip.batch?.yearLevel) === numericEnrollmentYear
  );
  const academicYearMatches = matchingSlips.filter((slip) =>
    String(slip.batch?.academicTerm?.academicYear) === enrollmentYear
  );
  const preferredSlips = yearLevelMatches.length
    ? yearLevelMatches
    : academicYearMatches.length
    ? academicYearMatches
    : matchingSlips;
  const distinctTerms = new Map(preferredSlips.map((slip) => [
    Number(slip.batch.academicTerm.id),
    slip.batch.academicTerm,
  ]));
  return distinctTerms.size === 1 ? [...distinctTerms.values()][0] : null;
}

function pairKey(academicTermId, courseId) {
  return `${Number(academicTermId)}:${Number(courseId)}`;
}

function isApproved(grade) {
  return grade?.gradeStatus === "APPROVED" && grade.gradePoints !== null && grade.gradePoints !== undefined;
}

function isPassed(grade) {
  return isApproved(grade) && String(grade.letterGrade || "").toUpperCase() !== "F" && Number(grade.gradePoints) >= 2;
}

function isFailed(grade) {
  return isApproved(grade) && (String(grade.letterGrade || "").toUpperCase() === "F" || Number(grade.gradePoints) < 2);
}

function latestAttempt(attempts) {
  return [...attempts].sort((left, right) => {
    const leftApproved = isApproved(left.grade);
    const rightApproved = isApproved(right.grade);
    if (leftApproved !== rightApproved) {
      return Number(leftApproved) - Number(rightApproved);
    }
    const leftDate = new Date(left.grade?.dateAwarded || left.updatedAt || left.createdAt || 0).getTime();
    const rightDate = new Date(right.grade?.dateAwarded || right.updatedAt || right.createdAt || 0).getTime();
    return leftDate - rightDate || Number(left.id) - Number(right.id);
  }).at(-1) || null;
}

async function loadFirstYearSlipRows(studentId) {
  return CourseSlip.findAll({
    where: { studentId },
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        required: true,
        where: { yearLevel: 1 },
        include: [
          {
            model: AcademicTerm,
            as: "academicTerm",
            required: true,
            attributes: ["id", "academicYear", "semester"],
          },
        ],
      },
      {
        model: CourseSlipItem,
        as: "items",
        required: false,
        attributes: ["courseId", "courseCode", "courseName", "creditHours"],
      },
    ],
    order: [["createdAt", "ASC"], ["id", "ASC"]],
  });
}

async function getFirstYearCohort(studentId, enrollments, student, progressionRecord) {
  const slips = await loadFirstYearSlipRows(studentId);
  const slipTerms = slips
    .map((slip) => slip.batch?.academicTerm)
    .filter(Boolean);
  const enrollmentTerms = enrollments
    .map((enrollment) => termForEnrollment(enrollment, slips))
    .filter(Boolean);
  const allTerms = [...slipTerms, ...enrollmentTerms];
  if (!allTerms.length) {
    return { academicYear: null, termIds: new Set(), slips: [] };
  }

  const years = [...new Set(allTerms.map((term) => String(term.academicYear)))].sort(compareAcademicYears);
  const isRepeatingFreshman = !student?.programId &&
    (Number(student?.yearLevel) === 1 || !student?.yearLevel);
  const latestYear = years.at(-1);
  const savedAllocationYear = progressionRecord?.allocationCohortAcademicYear;
  const academicYear = isRepeatingFreshman
    ? (savedAllocationYear && String(savedAllocationYear) === String(latestYear) ? savedAllocationYear : latestYear)
    : (savedAllocationYear || years[0]);
  const termIds = new Set(
    allTerms
      .filter((term) => String(term.academicYear) === academicYear && ["I", "II"].includes(normalizeSemester(term.semester)))
      .map((term) => Number(term.id))
  );
  const cohortSlips = slips.filter((slip) =>
    String(slip.batch?.academicTerm?.academicYear) === academicYear &&
    ["I", "II"].includes(normalizeSemester(slip.batch?.academicTerm?.semester))
  );
  return { academicYear, termIds, slips: cohortSlips };
}

async function loadStudentEnrollments(studentId) {
  return Enrollment.findAll({
    where: {
      studentId,
      status: { [Op.notIn]: ["DROPPED"] },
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
        attributes: ["id", "letterGrade", "gradePoints", "gradeStatus", "totalScore", "dateAwarded"],
      },
      {
        model: CourseSection,
        as: "courseSection",
        required: false,
        attributes: ["id", "academicTermId"],
        include: [
          {
            model: AcademicTerm,
            as: "academicTerm",
            required: false,
            attributes: ["id", "academicYear", "semester"],
          },
        ],
      },
    ],
    order: [["createdAt", "ASC"], ["id", "ASC"]],
  });
}

function buildFreshmanCourseRows(enrollments, cohort, qualificationSemesters = ["I", "II"]) {
  const includedSemesters = new Set(
    qualificationSemesters.map(normalizeSemester)
  );
  const rowsByPair = new Map();
  const enrollmentsInCohort = enrollments.filter((enrollment) => {
    const term = termForEnrollment(enrollment, cohort.slips);
    return term && String(term.academicYear) === String(cohort.academicYear) &&
      includedSemesters.has(normalizeSemester(term.semester));
  });

  for (const enrollment of enrollmentsInCohort) {
    const term = termForEnrollment(enrollment, cohort.slips);
    const key = pairKey(term.id, enrollment.courseId);
    const bucket = rowsByPair.get(key) || [];
    bucket.push(enrollment);
    rowsByPair.set(key, bucket);
  }

  const expectedPairs = new Map();
  for (const slip of cohort.slips) {
    const term = slip.batch?.academicTerm;
    if (!term || !includedSemesters.has(normalizeSemester(term.semester))) continue;
    for (const item of slip.items || []) {
      const key = pairKey(term.id, item.courseId);
      expectedPairs.set(key, {
        academicTermId: Number(term.id),
        semester: normalizeSemester(term.semester),
        courseId: Number(item.courseId),
        course: {
          id: Number(item.courseId),
          courseCode: item.courseCode,
          courseName: item.courseName,
          creditHours: Number(item.creditHours || 0),
        },
      });
    }
  }

  for (const enrollment of enrollmentsInCohort) {
    const term = termForEnrollment(enrollment, cohort.slips);
    const key = pairKey(term.id, enrollment.courseId);
    if (!expectedPairs.has(key)) {
      expectedPairs.set(key, {
        academicTermId: Number(term.id),
        semester: normalizeSemester(term.semester),
        courseId: Number(enrollment.courseId),
        course: enrollment.course,
      });
    }
  }

  const evaluatedPairs = [...expectedPairs.entries()].map(([key, expected]) => {
    const enrollment = latestAttempt(rowsByPair.get(key) || []);
    return {
      ...expected,
      enrollmentId: enrollment?.id || null,
      enrollmentStatus: enrollment?.status || null,
      grade: enrollment?.grade || null,
      course: enrollment?.course || expected.course,
      term: enrollment ? termForEnrollment(enrollment, cohort.slips) : { academicYear: cohort.academicYear, semester: expected.semester },
    };
  });

  const courseGroups = new Map();
  for (const item of evaluatedPairs) {
    const group = courseGroups.get(Number(item.courseId)) || [];
    group.push(item);
    courseGroups.set(Number(item.courseId), group);
  }
  const courses = [...courseGroups.values()].map((attempts) =>
    attempts.sort((left, right) =>
      compareTerms(left.term, right.term) || Number(left.enrollmentId || 0) - Number(right.enrollmentId || 0)
    ).at(-1)
  );

  const semesterSet = new Set(enrollmentsInCohort
    .map((enrollment) => normalizeSemester(termForEnrollment(enrollment, cohort.slips)?.semester)));
  const allRequiredAttemptsApproved = evaluatedPairs.length > 0 && evaluatedPairs.every((item) => isApproved(item.grade));
  return { courses, enrollmentsInCohort, semesterSet, allRequiredAttemptsApproved };
}

async function loadAvailablePrograms() {
  const programs = await Program.findAll({
    where: { status: "ACTIVE" },
    include: [
      {
        model: Department,
        as: "department",
        required: true,
        where: { status: "ACTIVE" },
        attributes: ["id", "code", "name", "collegeId"],
      },
    ],
    order: [["name", "ASC"]],
  });
  return programs.filter((program) => {
    const department = program.department;
    return String(department?.code || "").toUpperCase() !== "GENERAL" &&
      String(department?.name || "").toLowerCase() !== "general department";
  });
}

async function restoreGeneralDepartmentForStudent(studentId) {
  const student = await Student.findByPk(studentId, { attributes: ["id", "userId", "programId", "departmentProgram"] });
  if (!student?.userId || student.programId) return;
  const generalDepartment = await Department.findOne({
    where: {
      [Op.or]: [
        { code: "GENERAL" },
        { name: "General Department" },
      ],
    },
  });
  if (generalDepartment) {
    await User.update({ departmentId: generalDepartment.id }, { where: { id: student.userId } });
  }
  if (student.departmentProgram) {
    await student.update({ departmentProgram: null });
  }
}

async function getFreshmanProgression(studentId, options = {}) {
  const student = options.student || await Student.findByPk(studentId, {
    include: [{ model: Program, as: "program", required: false }],
  });
  if (!student) throw new Error("Student was not found.");

  const [record, enrollments, availablePrograms] = await Promise.all([
    FreshmanProgression.findOne({ where: { studentId } }),
    loadStudentEnrollments(studentId),
    loadAvailablePrograms(),
  ]);
  const gpaHistory = options.gpaHistory || await buildStudentGpaHistory(studentId, undefined, { approvedOnly: true });
  const cohort = await getFirstYearCohort(studentId, enrollments, student, record);
  const { courses, enrollmentsInCohort, semesterSet, allRequiredAttemptsApproved } = buildFreshmanCourseRows(enrollments, cohort, ["I"]);
  const approvedCourses = courses.filter((item) => isApproved(item.grade));
  const failedCourses = courses.filter((item) => isFailed(item.grade)).map((item) => ({
    courseId: item.courseId,
    courseCode: item.course?.courseCode || "",
    courseName: item.course?.courseName || "",
    letterGrade: item.grade.letterGrade,
    gradePoints: Number(item.grade.gradePoints),
    semester: item.semester,
    enrollmentId: item.enrollmentId,
  }));
  const freshmanSemesterRecord = gpaHistory.terms.find((term) =>
    String(term.academicTerm?.academicYear) === String(cohort.academicYear) &&
    normalizeSemester(term.academicTerm?.semester) === "I"
  );
  const gpa = freshmanSemesterRecord?.semesterGpa ?? null;
  const minimumGpa = minimumFreshmanGpa(student.gender);
  const hasSemesterI = semesterSet.has("I");
  const isComplete = courses.length > 0 && hasSemesterI && allRequiredAttemptsApproved;
  const meetsGpaMinimum = gpa !== null && gpa >= minimumGpa;
  const withinFailedCourseLimit = failedCourses.length <= MAX_FRESHMAN_FAILED_COURSES;
  const academicallyEligible = isComplete && meetsGpaMinimum && withinFailedCourseLimit;

  const failedCourseIds = new Set(failedCourses.map((course) => Number(course.courseId)));
  const latestApprovedRetakes = new Map();
  for (const enrollment of enrollments) {
    if (!failedCourseIds.has(Number(enrollment.courseId)) || !isApproved(enrollment.grade)) continue;
    const term = termForEnrollment(enrollment);
    const key = Number(enrollment.courseId);
    const freshmanFailure = failedCourses.find((course) => Number(course.courseId) === key);
    if (!term || compareTerms(term, { academicYear: cohort.academicYear, semester: freshmanFailure?.semester }) <= 0) continue;
    const previous = latestApprovedRetakes.get(key);
    const attemptedAt = new Date(enrollment.grade.dateAwarded || enrollment.updatedAt || enrollment.createdAt || 0).getTime();
    const previousAt = previous ? new Date(previous.grade.dateAwarded || previous.updatedAt || previous.createdAt || 0).getTime() : -1;
    if (!previous || attemptedAt >= previousAt) latestApprovedRetakes.set(key, enrollment);
  }
  const outstandingRetakeCourses = failedCourses.filter((course) => {
    const retake = latestApprovedRetakes.get(Number(course.courseId));
    return !retake || !isPassed(retake.grade);
  });

  const preferenceIds = Array.isArray(record?.preferredDepartmentIds)
    ? record.preferredDepartmentIds.map(Number)
    : [];
  const departments = new Map();
  for (const program of availablePrograms) {
    const departmentId = Number(program.departmentId);
    if (!departments.has(departmentId)) {
      departments.set(departmentId, {
        departmentId,
        departmentName: program.department?.name || "",
        programs: [],
      });
    }
    departments.get(departmentId).programs.push({
      id: Number(program.id),
      code: program.code,
      name: program.name,
    });
  }
  const preferences = preferenceIds
    .map((departmentId, index) => {
      const department = departments.get(departmentId);
      if (!department) return null;
      return {
        rank: index + 1,
        departmentId,
        departmentName: department.departmentName,
        programs: department.programs,
      };
    })
    .filter(Boolean);

  let status = "FRESHMAN_IN_PROGRESS";
  let reason = "Complete the required Year 1 Semester I courses and receive approved grades.";
  if (isComplete && (!meetsGpaMinimum || !withinFailedCourseLimit)) {
    status = "REPEAT_FRESHMAN";
    if (!withinFailedCourseLimit) {
      reason = `More than ${MAX_FRESHMAN_FAILED_COURSES} failed courses; repeat the Freshman year.`;
    } else {
      reason = `Freshman GPA ${Number(gpa).toFixed(2)} is below the required ${minimumGpa.toFixed(2)}; repeat the Freshman year.`;
    }
  } else if (academicallyEligible && preferences.length === 0) {
    status = "AWAITING_DEPARTMENT_PREFERENCES";
    reason = "Submit ranked active department preferences to enter the capacity-based placement ranking.";
  } else if (academicallyEligible && student.programId) {
    status = "PLACED";
    reason = outstandingRetakeCourses.length
      ? `Placed. Clear ${outstandingRetakeCourses.length} outstanding failed course${outstandingRetakeCourses.length === 1 ? "" : "s"}.`
      : "Placed in a department/program; freshman requirements are cleared.";
  } else if (academicallyEligible && record?.allocationCohortAcademicYear === String(cohort.academicYear) && record?.allocatedDepartmentId) {
    status = "ALLOCATED_TO_DEPARTMENT";
    reason = `Allocated to ${departments.get(Number(record.allocatedDepartmentId))?.departmentName || "the selected department"}; Registrar finalizes the program and curriculum.`;
  } else if (academicallyEligible && record?.allocationRunAt && record?.allocationCohortAcademicYear === String(cohort.academicYear)) {
    status = "WAITLISTED_FOR_DEPARTMENT";
    reason = "All ranked department choices are full or have no capacity configured; you remain on the placement waitlist.";
  } else if (academicallyEligible && preferences.length > 0) {
    status = "READY_FOR_PLACEMENT";
    reason = "Eligible for capacity-based placement. Candidates are ranked by approved Freshman GPA.";
  }

  return {
    studentId: Number(student.id),
    studentNumber: student.studentId,
    gender: student.gender,
    status,
    reason,
    isComplete,
    qualificationSemester: "I",
    hasRequiredSemester: hasSemesterI,
    courseCount: courses.length,
    passedCourseCount: approvedCourses.filter((item) => isPassed(item.grade)).length,
    approvedCourseCount: approvedCourses.length,
    pendingCourseCount: courses.length - approvedCourses.length,
    failedCourseCount: failedCourses.length,
    failedCourses,
    outstandingRetakeCourses,
    gpa,
    minimumGpa,
    meetsGpaMinimum,
    withinFailedCourseLimit,
    academicallyEligible,
    eligible: ["READY_FOR_PLACEMENT", "ALLOCATED_TO_DEPARTMENT", "WAITLISTED_FOR_DEPARTMENT", "PLACED"].includes(status),
    preferences,
    preferredDepartmentIds: preferenceIds,
    allocatedDepartmentId: record?.allocatedDepartmentId || null,
    allocatedDepartmentName: departments.get(Number(record?.allocatedDepartmentId))?.departmentName || null,
    allocationRank: record?.allocationRank ?? null,
    allocationRunAt: record?.allocationRunAt || null,
    allocationCohortAcademicYear: record?.allocationCohortAcademicYear || null,
    selectedProgramId: student.programId || null,
    selectedProgramName: student.program?.name || student.departmentProgram || null,
    cohortAcademicYear: cohort.academicYear,
    semestersWithEnrollments: [...semesterSet].sort(),
    freshmanEnrollmentCount: enrollmentsInCohort.length,
  };
}

async function saveDepartmentPreferences(studentId, departmentIds) {
  if (!Array.isArray(departmentIds) || departmentIds.length === 0) {
    throw new Error("Choose and rank at least one department.");
  }
  const normalizedIds = departmentIds.map(Number);
  if (normalizedIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new Error("Every preferred department must have a valid ID.");
  }
  if (new Set(normalizedIds).size !== normalizedIds.length) {
    throw new Error("A department can only appear once in your ranked preferences.");
  }

  const progression = await getFreshmanProgression(studentId);
  if (progression.selectedProgramId) {
    throw new Error("Department preferences cannot be changed after final program placement; contact the Registrar.");
  }
  if (Number(progression.allocationRank) === 0 && progression.allocatedDepartmentId) {
    throw new Error("Your department was manually assigned by the Registrar. Contact the Registrar if it needs to be changed.");
  }
  if (progression.allocatedDepartmentId) {
    await restoreGeneralDepartmentForStudent(studentId);
  }
  if (!progression.isComplete) {
    throw new Error("Finish the Year 1 Semester I courses and wait for all grades to be approved before submitting preferences.");
  }
  if (!progression.meetsGpaMinimum || !progression.withinFailedCourseLimit) {
    throw new Error(progression.reason);
  }

  const activePrograms = await loadAvailablePrograms();
  const activeIds = new Set(activePrograms.map((program) => Number(program.departmentId)));
  const invalidIds = normalizedIds.filter((id) => !activeIds.has(id));
  if (invalidIds.length) {
    throw new Error("Preferences must contain only departments with active programs and cannot include the General Department.");
  }

  const [record] = await FreshmanProgression.findOrCreate({
    where: { studentId },
    defaults: { studentId, preferredDepartmentIds: [] },
  });
  await record.update({
    preferredDepartmentIds: normalizedIds,
    preferencesSubmittedAt: new Date(),
    allocatedDepartmentId: null,
    allocationRank: null,
    allocationCohortAcademicYear: null,
    allocationRunAt: null,
  });
  return getFreshmanProgression(studentId);
}

async function getFreshmanProgressionCandidates() {
  const students = await Student.findAll({
    include: [
      {
        model: Program,
        as: "program",
        required: false,
        attributes: ["id", "name", "code", "departmentId"],
        include: [
          {
            model: Department,
            as: "department",
            required: false,
            attributes: ["id", "name", "code"],
          },
        ],
      },
      {
        model: User,
        as: "user",
        required: false,
        attributes: ["id", "departmentId"],
        include: [
          {
            model: Department,
            as: "department",
            required: false,
            attributes: ["id", "name", "code", "program", "durationYears", "collegeId"],
          },
        ],
      },
      { model: FreshmanProgression, as: "freshmanProgression", required: false, attributes: ["studentId"] },
    ],
    order: [["firstName", "ASC"], ["lastName", "ASC"]],
  });
  const candidates = [];
  for (const student of students) {
    const gpaHistory = await buildStudentGpaHistory(student.id, undefined, { approvedOnly: true });
    const progression = await getFreshmanProgression(student.id, { student, gpaHistory });
    if (!progression.freshmanEnrollmentCount && !student.freshmanProgression && !student.programId) continue;
    const freshmanSemesterRecord = gpaHistory.terms.find((term) =>
      String(term.academicTerm?.academicYear) === String(progression.cohortAcademicYear) &&
      normalizeSemester(term.academicTerm?.semester) === "I"
    );
    const semesterRecord = Number(freshmanSemesterRecord?.approvedCreditHours) > 0
      ? freshmanSemesterRecord
      : [...gpaHistory.terms].reverse().find((term) => Number(term.approvedCreditHours) > 0) || null;
    const assignedDepartment = student.user?.department || null;
    const departmentProgram = student.departmentProgram || assignedDepartment?.program || null;
    const academicProgram = student.program
      ? {
          id: student.program.id,
          code: student.program.code,
          name: student.program.name,
          degreeLevel: student.program.degreeLevel || student.degreeLevel || null,
          durationYears: student.program.durationYears || null,
          departmentId: student.program.departmentId,
        }
      : departmentProgram
        ? {
            id: null,
            code: null,
            name: departmentProgram,
            degreeLevel: student.degreeLevel || null,
            durationYears: assignedDepartment?.durationYears || null,
            departmentId: assignedDepartment?.id || progression.allocatedDepartmentId || null,
          }
        : null;
    candidates.push({
      student: {
        id: student.id,
        studentId: student.studentId,
        firstName: student.firstName,
        lastName: student.lastName,
        fullName: `${student.firstName} ${student.lastName}`.trim(),
        gender: student.gender,
        yearLevel: student.yearLevel,
        programId: student.programId,
        departmentProgram,
        departmentId: student.program?.departmentId || assignedDepartment?.id || progression.allocatedDepartmentId || null,
        departmentName: student.program?.department?.name || assignedDepartment?.name || progression.allocatedDepartmentName || null,
        userId: student.userId,
      },
      academic: {
        programId: student.programId || null,
        program: academicProgram,
        department: student.program?.department || assignedDepartment || null,
      },
      progression,
      academicGpa: {
        cumulativeGpa: gpaHistory.cumulativeGpa,
        semesterGpa: semesterRecord?.semesterGpa ?? null,
        semesterTerm: semesterRecord?.academicTerm
          ? `${semesterRecord.academicTerm.academicYear} · Semester ${semesterRecord.academicTerm.semester}`
          : null,
        hasUnassignedApprovedGrades: gpaHistory.hasUnassignedApprovedGrades,
        source: "APPROVED_GRADE_HISTORY",
      },
    });
  }
  candidates.sort((left, right) => {
    return Number(right.progression.gpa ?? -1) - Number(left.progression.gpa ?? -1) ||
      String(left.student.studentId || left.student.id).localeCompare(String(right.student.studentId || right.student.id), "en", { numeric: true });
  });
  return candidates;
}

async function validatePlacement(student, programId) {
  const progression = await getFreshmanProgression(student.id, { student });
  if (!progression.academicallyEligible) {
    throw new Error(progression.reason || "Student is not academically eligible for department placement.");
  }
  const programs = await loadAvailablePrograms();
  const selectedProgram = programs.find((program) => Number(program.id) === Number(programId));
  if (!progression.allocatedDepartmentId || !progression.allocationCohortAcademicYear) {
    throw new Error("Run department capacity allocation before assigning a program or curriculum.");
  }
  if (!selectedProgram || Number(selectedProgram.departmentId) !== Number(progression.allocatedDepartmentId)) {
    throw new Error("The selected program must belong to the department allocated to this student.");
  }
  return progression;
}

async function validateFreshmanRetakeClearance(studentId, targetYearLevel, options = {}) {
  const yearLevel = Number(targetYearLevel);
  if (!Number.isInteger(yearLevel) || yearLevel < 3) return null;
  const progression = await getFreshmanProgression(studentId, { student: options.student });
  if (progression.outstandingRetakeCourses.length > 0) {
    const courses = progression.outstandingRetakeCourses
      .map((course) => course.courseCode || course.courseName || `course ${course.courseId}`)
      .join(", ");
    throw new Error(`Year 3 registration is blocked until all Freshman failed courses are cleared: ${courses}.`);
  }
  return progression;
}

function getActiveDepartmentOptions(programs) {
  const departments = new Map();
  for (const program of programs) {
    const id = Number(program.departmentId);
    if (!departments.has(id)) {
      departments.set(id, {
        id,
        code: program.department?.code || "",
        name: program.department?.name || "",
        programs: [],
      });
    }
    departments.get(id).programs.push({ id: Number(program.id), code: program.code, name: program.name });
  }
  return [...departments.values()].sort((left, right) => left.name.localeCompare(right.name));
}

function validateManualDepartmentAssignment({
  progression,
  departmentId,
  departments,
  capacity,
  otherAllocatedCount,
  studentProgramId,
}) {
  if (!progression?.academicallyEligible) {
    throw new Error(progression?.reason || "Only academically qualified Freshman students can be assigned to a department.");
  }
  if (studentProgramId) {
    throw new Error("This student already has a final program placement. Remove the program placement before changing departments.");
  }
  if (!progression.cohortAcademicYear) {
    throw new Error("The student's Freshman cohort academic year could not be determined.");
  }
  if (!departments.some((department) => Number(department.id) === Number(departmentId))) {
    throw new Error("Select an active department that has at least one active program.");
  }
  if (capacity !== null && capacity !== undefined && otherAllocatedCount >= Number(capacity)) {
    throw new Error(`The selected department has no remaining capacity for ${progression.cohortAcademicYear}.`);
  }
}

async function manuallyAssignFreshmanDepartment(studentId, departmentId) {
  const normalizedStudentId = Number(studentId);
  const normalizedDepartmentId = Number(departmentId);
  if (!Number.isInteger(normalizedStudentId) || normalizedStudentId <= 0) {
    throw new Error("A valid student is required.");
  }
  if (!Number.isInteger(normalizedDepartmentId) || normalizedDepartmentId <= 0) {
    throw new Error("A valid department is required.");
  }

  const [progression, student, departments] = await Promise.all([
    getFreshmanProgression(normalizedStudentId),
    Student.findByPk(normalizedStudentId, { attributes: ["id", "userId", "programId", "departmentProgram"] }),
    loadAvailablePrograms().then(getActiveDepartmentOptions),
  ]);
  if (!student) throw new Error("Student was not found.");

  const cohortAcademicYear = String(progression.cohortAcademicYear || "");
  const [capacityRecord, allocations] = await Promise.all([
    FreshmanDepartmentCapacity.findOne({
      where: { departmentId: normalizedDepartmentId, cohortAcademicYear },
    }),
    FreshmanProgression.findAll({
      where: { allocationCohortAcademicYear: cohortAcademicYear, allocatedDepartmentId: normalizedDepartmentId },
      attributes: ["studentId"],
    }),
  ]);
  const otherAllocatedCount = allocations.filter((record) =>
    Number(record.studentId) !== normalizedStudentId
  ).length;
  const selectedDepartment = await Department.findByPk(normalizedDepartmentId, {
    attributes: ["id", "program"],
  });
  if (!selectedDepartment) throw new Error("Selected department was not found.");
  validateManualDepartmentAssignment({
    progression,
    departmentId: normalizedDepartmentId,
    departments,
    capacity: capacityRecord ? Number(capacityRecord.capacity) : null,
    otherAllocatedCount,
    studentProgramId: student.programId,
  });

  const [record] = await FreshmanProgression.findOrCreate({
    where: { studentId: normalizedStudentId },
    defaults: { studentId: normalizedStudentId, preferredDepartmentIds: [] },
  });
  await record.update({
    allocatedDepartmentId: normalizedDepartmentId,
    allocationRank: 0,
    allocationCohortAcademicYear: cohortAcademicYear,
    allocationRunAt: new Date(),
  });
  await student.update({ departmentProgram: selectedDepartment.program || null });
  if (student.userId) {
    await User.update(
      { departmentId: normalizedDepartmentId },
      { where: { id: student.userId } }
    );
  }
  return getFreshmanProgression(normalizedStudentId);
}

async function getFreshmanDepartmentCapacities(requestedAcademicYear) {
  const candidates = await getFreshmanProgressionCandidates();
  const academicYears = [...new Set(candidates
    .map((candidate) => candidate.progression.cohortAcademicYear)
    .filter(Boolean)
    .map(String))].sort(compareAcademicYears);
  const academicYear = requestedAcademicYear
    ? String(requestedAcademicYear).trim()
    : (academicYears.at(-1) || "");
  if (!academicYear) return { academicYear: "", academicYears, departments: [] };

  const [programs, capacityRows, allocationRows] = await Promise.all([
    loadAvailablePrograms(),
    FreshmanDepartmentCapacity.findAll({ where: { cohortAcademicYear: academicYear } }),
    FreshmanProgression.findAll({
      where: { allocationCohortAcademicYear: academicYear },
      attributes: ["studentId", "allocatedDepartmentId"],
    }),
  ]);
  const savedCapacities = new Map(capacityRows.map((row) => [Number(row.departmentId), row]));
  const allocationCounts = new Map();
  for (const row of allocationRows) {
    if (row.allocatedDepartmentId) {
      const departmentId = Number(row.allocatedDepartmentId);
      allocationCounts.set(departmentId, (allocationCounts.get(departmentId) || 0) + 1);
    }
  }

  const departments = getActiveDepartmentOptions(programs).map((department) => {
    const record = savedCapacities.get(department.id);
    const allocatedCount = allocationCounts.get(department.id) || 0;
    const capacity = record ? Number(record.capacity) : null;
    return {
      ...department,
      capacity,
      configured: Boolean(record),
      allocatedCount,
      remainingSeats: capacity === null ? null : Math.max(0, capacity - allocatedCount),
    };
  });
  return { academicYear, academicYears, departments };
}

async function saveFreshmanDepartmentCapacity(departmentId, academicYear, capacity, userId) {
  const id = Number(departmentId);
  const normalizedYear = String(academicYear || "").trim();
  const seats = Number(capacity);
  if (!Number.isInteger(id) || id <= 0) throw new Error("A valid department is required.");
  if (!normalizedYear || normalizedYear.length > 40) throw new Error("A valid Freshman cohort academic year is required.");
  if (!Number.isInteger(seats) || seats < 0) throw new Error("Department capacity must be a whole number of zero or more.");

  const availableDepartments = getActiveDepartmentOptions(await loadAvailablePrograms());
  const department = availableDepartments.find((item) => item.id === id);
  if (!department) throw new Error("Only active departments with active programs can receive Freshman allocations.");

  const currentAllocations = await FreshmanProgression.findAll({
    where: { allocationCohortAcademicYear: normalizedYear, allocatedDepartmentId: id },
    attributes: ["studentId"],
  });
  const allocatedStudentIds = currentAllocations.map((item) => Number(item.studentId));
  if (seats < allocatedStudentIds.length) {
    throw new Error(`Capacity cannot be lower than the ${allocatedStudentIds.length} students already assigned to this department for ${normalizedYear}.`);
  }

  const [record] = await FreshmanDepartmentCapacity.findOrCreate({
    where: { departmentId: id, cohortAcademicYear: normalizedYear },
    defaults: { departmentId: id, cohortAcademicYear: normalizedYear, capacity: seats, updatedBy: userId || null },
  });
  await record.update({ capacity: seats, updatedBy: userId || null });
  return getFreshmanDepartmentCapacities(normalizedYear);
}

async function allocateFreshmanDepartments(academicYear) {
  const normalizedYear = String(academicYear || "").trim();
  if (!normalizedYear || normalizedYear.length > 40) throw new Error("A Freshman cohort academic year is required.");

  const candidates = await getFreshmanProgressionCandidates();
  const cohortCandidates = candidates.filter((candidate) =>
    String(candidate.progression.cohortAcademicYear || "") === normalizedYear
  );
  for (const candidate of cohortCandidates) {
    if (
      candidate.student.programId ||
      !candidate.progression.allocationRunAt ||
      Number(candidate.progression.allocationRank) === 0
    ) continue;
    if (candidate.progression.allocatedDepartmentId) {
      await restoreGeneralDepartmentForStudent(candidate.student.id);
    }
    const record = await FreshmanProgression.findOne({ where: { studentId: candidate.student.id } });
    if (record) {
      await record.update({
        allocatedDepartmentId: null,
        allocationRank: null,
        allocationCohortAcademicYear: null,
        allocationRunAt: null,
      });
    }
  }
  const capacities = await FreshmanDepartmentCapacity.findAll({
    where: { cohortAcademicYear: normalizedYear },
  });
  const capacityByDepartment = new Map(capacities.map((row) => [Number(row.departmentId), Number(row.capacity)]));
  const usedCapacity = new Map();
  for (const candidate of cohortCandidates) {
    if (
      candidate.progression.allocatedDepartmentId &&
      (candidate.student.programId || Number(candidate.progression.allocationRank) === 0)
    ) {
      const id = Number(candidate.progression.allocatedDepartmentId);
      usedCapacity.set(id, (usedCapacity.get(id) || 0) + 1);
    }
  }

  const allocationRunAt = new Date();
  const eligible = cohortCandidates.filter((candidate) =>
    candidate.progression.academicallyEligible &&
    candidate.progression.preferredDepartmentIds.length > 0 &&
    !candidate.student.programId &&
    !(candidate.progression.allocatedDepartmentId && Number(candidate.progression.allocationRank) === 0)
  );
  eligible.sort((left, right) =>
    Number(right.progression.gpa ?? -1) - Number(left.progression.gpa ?? -1) ||
    String(left.student.studentId || left.student.id).localeCompare(String(right.student.studentId || right.student.id), "en", { numeric: true })
  );

  const allocations = [];
  let waitlistedCount = 0;
  for (const candidate of eligible) {
    const record = await FreshmanProgression.findOne({ where: { studentId: candidate.student.id } });
    if (!record) continue;
    let assignedDepartmentId = null;
    let preferenceRank = null;
    for (const preference of candidate.progression.preferences) {
      const departmentId = Number(preference.departmentId);
      const capacity = capacityByDepartment.get(departmentId);
      if (capacity === undefined) continue;
      const used = usedCapacity.get(departmentId) || 0;
      if (used >= capacity) continue;
      assignedDepartmentId = departmentId;
      preferenceRank = Number(preference.rank);
      usedCapacity.set(departmentId, used + 1);
      break;
    }
    await record.update({
      allocatedDepartmentId: assignedDepartmentId,
      allocationRank: preferenceRank,
      allocationCohortAcademicYear: normalizedYear,
      allocationRunAt,
    });
    if (assignedDepartmentId) {
      const assignedDepartment = await Department.findByPk(assignedDepartmentId, { attributes: ["id", "program"] });
      const assignedStudent = await Student.findByPk(candidate.student.id, { attributes: ["id", "departmentProgram"] });
      if (assignedStudent) await assignedStudent.update({ departmentProgram: assignedDepartment?.program || null });
      if (candidate.student.userId) {
        await User.update(
          { departmentId: assignedDepartmentId },
          { where: { id: candidate.student.userId } }
        );
      }
      allocations.push({
        studentId: candidate.student.id,
        studentNumber: candidate.student.studentId,
        fullName: candidate.student.fullName,
        departmentId: assignedDepartmentId,
        departmentName: candidate.progression.preferences.find((item) => Number(item.departmentId) === assignedDepartmentId)?.departmentName || "",
        preferenceRank,
        gpa: candidate.progression.gpa,
      });
    } else {
      waitlistedCount += 1;
    }
  }

  return {
    academicYear: normalizedYear,
    eligibleCount: eligible.length,
    allocatedCount: allocations.length,
    waitlistedCount,
    allocations,
    capacitySummary: await getFreshmanDepartmentCapacities(normalizedYear),
  };
}

module.exports = {
  MAX_FRESHMAN_FAILED_COURSES,
  compareTerms,
  isFailed,
  isPassed,
  buildFreshmanCourseRows,
  minimumFreshmanGpa,
  getFreshmanProgression,
  getFreshmanProgressionCandidates,
  getFreshmanDepartmentCapacities,
  saveFreshmanDepartmentCapacity,
  allocateFreshmanDepartments,
  manuallyAssignFreshmanDepartment,
  validateManualDepartmentAssignment,
  validateFreshmanRetakeClearance,
  saveDepartmentPreferences,
  validatePlacement,
};
