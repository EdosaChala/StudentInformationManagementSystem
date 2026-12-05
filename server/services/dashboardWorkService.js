const { Op } = require("sequelize");
const {
  AcademicTerm,
  College,
  Course,
  CourseSlip,
  CourseSlipBatch,
  CourseSlipItem,
  CourseSection,
  Department,
  Enrollment,
  FreshmanApplication,
  Grade,
  Program,
  SemesterRegistration,
  Student,
  User,
} = require("../models");

const emptySummary = () => ({
  activeStudents: 0,
  activeCourses: 0,
  currentEnrollments: 0,
  totalGrades: 0,
  activeUsers: 0,
});

function termDetails(term) {
  if (!term) return null;
  return {
    id: term.id,
    academicYear: term.academicYear,
    semester: term.semester,
    termStatus: term.termStatus,
    registrationStatus: term.registrationStatus,
    registrationStart: term.registrationStart,
    registrationEnd: term.registrationEnd,
  };
}

async function getStudentCurrentCourses(studentId, currentTerm) {
  if (!currentTerm?.id) return [];

  const [slips, sectionEnrollments] = await Promise.all([
    CourseSlip.findAll({
      where: { studentId },
      attributes: ["id", "generatedAt", "status"],
      include: [
        {
          model: CourseSlipBatch,
          as: "batch",
          required: true,
          where: { academicTermId: currentTerm.id, status: { [Op.ne]: "CANCELLED" } },
          attributes: ["academicTermId", "yearLevel", "status"],
        },
        {
          model: CourseSlipItem,
          as: "items",
          required: false,
          attributes: ["courseId", "courseCode", "courseName", "creditHours"],
        },
      ],
      order: [["generatedAt", "DESC"], ["id", "DESC"]],
      limit: 1,
    }),
    Enrollment.findAll({
      where: { studentId, status: "ENROLLED" },
      attributes: ["id", "courseId", "courseSectionId"],
      include: [
        {
          model: Course,
          as: "course",
          required: true,
          attributes: ["id", "courseCode", "courseName", "creditHours"],
        },
        {
          model: CourseSection,
          as: "courseSection",
          required: true,
          where: { academicTermId: currentTerm.id, status: { [Op.ne]: "CANCELLED" } },
          attributes: ["sectionCode", "academicTermId"],
        },
        {
          model: Grade,
          as: "grade",
          required: false,
          attributes: ["letterGrade", "gradePoints", "gradeStatus"],
        },
      ],
    }),
  ]);

  const courses = new Map();
  const latestSlip = slips[0]?.get({ plain: true });
  for (const item of latestSlip?.items || []) {
    const courseId = Number(item.courseId);
    courses.set(courseId, {
      id: courseId,
      courseCode: item.courseCode,
      courseName: item.courseName,
      creditHours: Number(item.creditHours) || 0,
      sectionCode: null,
      gradeStatus: "TERM_UNRESOLVED",
      letterGrade: null,
      source: "COURSE_SLIP",
    });
  }

  for (const instance of sectionEnrollments) {
    const enrollment = instance.get({ plain: true });
    const course = enrollment.course;
    const courseId = Number(course?.id || enrollment.courseId);
    if (!courseId) continue;
    const row = courses.get(courseId) || {
      id: courseId,
      courseCode: course?.courseCode || "—",
      courseName: course?.courseName || "Course",
      creditHours: Number(course?.creditHours) || 0,
      source: "COURSE_SECTION",
    };
    row.sectionCode = enrollment.courseSection?.sectionCode || row.sectionCode;
    row.gradeStatus = enrollment.grade?.gradeStatus || "NOT_GRADED";
    row.letterGrade = row.gradeStatus === "APPROVED" ? enrollment.grade?.letterGrade || null : null;
    row.gradePoints = row.gradeStatus === "APPROVED" ? Number(enrollment.grade?.gradePoints) || 0 : null;
    courses.set(courseId, row);
  }

  return [...courses.values()].sort((a, b) => String(a.courseCode).localeCompare(String(b.courseCode)));
}

async function getCurrentTerm() {
  return AcademicTerm.findOne({
    where: { isCurrent: true, termStatus: "ACTIVE" },
    attributes: ["id", "academicYear", "semester", "termStatus", "registrationStatus", "registrationStart", "registrationEnd"],
    order: [["academicYear", "DESC"], ["semester", "ASC"]],
  });
}

async function getUniversityWork(role, currentTerm) {
  const [pendingFreshmanApplications, gradesAwaitingDepartments, termRegistrations] = await Promise.all([
    FreshmanApplication.count({ where: { status: "Pending" } }),
    Grade.count({ where: { gradeStatus: "SENT_TO_DEPARTMENT_HEAD" } }),
    currentTerm
      ? SemesterRegistration.count({ where: { academicTermId: currentTerm.id, status: "REGISTERED" } })
      : Promise.resolve(0),
  ]);
  const [activeStudents, activeCourses, currentEnrollments, totalGrades, activeUsers] = await Promise.all([
    Student.count({ where: { status: "ACTIVE" } }),
    Course.count({ where: { status: "ACTIVE" } }),
    Enrollment.count({ where: { status: "ENROLLED" } }),
    Grade.count(),
    User.count({ where: { isActive: true } }),
  ]);
  const roleTitle = role === "ADMIN" ? "University-wide system administration" : "University Registrar";
  return {
    summary: { activeStudents, activeCourses, currentEnrollments, totalGrades, activeUsers },
    work: {
      role,
      identity: {
        title: roleTitle,
        scope: "University-wide",
        description: "Campus-level records and academic operations.",
      },
      university: {
        currentTerm: termDetails(currentTerm),
        pendingFreshmanApplications,
        gradesAwaitingDepartments,
        termRegistrations,
      },
    },
  };
}

async function getDepartmentHeadWork(user, currentTerm) {
  const departmentId = Number(user.departmentId);
  if (!Number.isInteger(departmentId) || departmentId < 1) {
    return {
      summary: emptySummary(),
      work: {
        role: user.role,
        identity: { title: "Department Head", scope: "Department not assigned", description: "Ask a COLLEAGUE DEAN to link your account to the department you lead." },
        departmentHead: { department: null, currentTerm: termDetails(currentTerm), summary: emptySummary(), pendingCourseSubmissions: [] },
      },
    };
  }

  const [department, courses, programs, facultyCount, activeUsers] = await Promise.all([
    Department.findByPk(departmentId, { attributes: ["id", "code", "name", "durationYears", "collegeId"] }),
    Course.findAll({
      where: { departmentId },
      attributes: ["id", "courseCode", "courseName", "creditHours", "status"],
      order: [["courseCode", "ASC"]],
    }),
    Program.findAll({ where: { departmentId }, attributes: ["id"], raw: true }),
    User.count({ where: { departmentId, role: "LECTURE", isActive: true } }),
    User.count({ where: { departmentId, isActive: true } }),
  ]);
  const courseIds = courses.map((course) => Number(course.id));
  const programIds = programs.map((program) => Number(program.id));
  const [activeStudents, currentEnrollments, totalGrades, submittedGrades] = await Promise.all([
    programIds.length ? Student.count({ where: { programId: { [Op.in]: programIds }, status: "ACTIVE" } }) : 0,
    courseIds.length ? Enrollment.count({ where: { courseId: { [Op.in]: courseIds }, status: "ENROLLED" } }) : 0,
    courseIds.length
      ? Enrollment.count({
          where: { courseId: { [Op.in]: courseIds } },
          include: [{ model: Grade, as: "grade", required: true }],
        })
      : 0,
    Grade.findAll({
      where: { gradeStatus: "SENT_TO_DEPARTMENT_HEAD" },
      attributes: ["id", "sentToDepartmentHeadAt"],
      include: [{
        model: Enrollment,
        as: "enrollment",
        required: true,
        attributes: ["id", "courseId"],
        include: [{
          model: Course,
          as: "course",
          required: true,
          where: { departmentId },
          attributes: ["id", "courseCode", "courseName"],
        }],
      }],
      order: [["sentToDepartmentHeadAt", "ASC"]],
    }),
  ]);

  const groups = new Map();
  for (const instance of submittedGrades) {
    const row = instance.get({ plain: true });
    const course = row.enrollment?.course;
    if (!course) continue;
    const courseId = Number(course.id);
    if (!groups.has(courseId)) {
      groups.set(courseId, {
        courseId,
        courseCode: course.courseCode,
        courseName: course.courseName,
        studentCount: 0,
        latestSubmittedAt: row.sentToDepartmentHeadAt,
      });
    }
    const group = groups.get(courseId);
    group.studentCount += 1;
    if (row.sentToDepartmentHeadAt && (!group.latestSubmittedAt || new Date(row.sentToDepartmentHeadAt) > new Date(group.latestSubmittedAt))) {
      group.latestSubmittedAt = row.sentToDepartmentHeadAt;
    }
  }

  const summary = {
    activeStudents,
    activeCourses: courses.filter((course) => course.status === "ACTIVE").length,
    currentEnrollments,
    totalGrades,
    activeUsers,
  };
  return {
    summary,
    work: {
      role: user.role,
      identity: {
        title: "Department Head",
        scope: department ? `${department.name} (${department.code})` : "Assigned department",
        description: department ? `You lead the ${department.name} department.` : "Your department assignment is being loaded.",
      },
      departmentHead: {
        department: department ? { id: department.id, code: department.code, name: department.name, durationYears: department.durationYears } : null,
        currentTerm: termDetails(currentTerm),
        summary: { ...summary, activeFaculty: facultyCount },
        pendingCourseSubmissions: [...groups.values()].sort((a, b) => a.courseCode.localeCompare(b.courseCode)),
      },
    },
  };
}

async function getFacultyWork(user, currentTerm) {
  const [directCourses, department] = await Promise.all([
    Course.findAll({
      where: { facultyId: user.id, status: "ACTIVE" },
      attributes: ["id", "courseCode", "courseName", "creditHours", "status"],
      order: [["courseCode", "ASC"]],
    }),
    user.departmentId ? Department.findByPk(user.departmentId, { attributes: ["id", "code", "name"] }) : null,
  ]);

  const directCourseIds = directCourses.map((course) => Number(course.id));
  const sectionWhere = {
    status: { [Op.ne]: "CANCELLED" },
    ...(currentTerm ? { academicTermId: currentTerm.id } : {}),
    [Op.or]: [
      { facultyId: user.id },
      ...(directCourseIds.length ? [{ courseId: { [Op.in]: directCourseIds }, facultyId: null }] : []),
    ],
  };
  const assignedSections = await CourseSection.findAll({
    where: sectionWhere,
    attributes: ["id", "courseId", "sectionCode", "academicTermId", "status", "facultyId"],
    include: [
      { model: Course, as: "course", required: true, attributes: ["id", "courseCode", "courseName", "creditHours", "status"] },
      { model: AcademicTerm, as: "academicTerm", required: false, attributes: ["id", "academicYear", "semester"] },
    ],
    order: [["courseId", "ASC"], ["sectionCode", "ASC"]],
  });

  const courseMap = new Map();
  for (const course of directCourses) {
    courseMap.set(Number(course.id), {
      id: course.id,
      courseCode: course.courseCode,
      courseName: course.courseName,
      creditHours: course.creditHours,
      sections: [],
      assignedDirectly: true,
      enrolledStudentCount: 0,
      ungradedCount: 0,
      draftCount: 0,
      returnedCount: 0,
      awaitingDepartmentHeadCount: 0,
      approvedCount: 0,
    });
  }
  for (const section of assignedSections) {
    const course = section.course;
    const courseId = Number(course.id);
    if (!courseMap.has(courseId)) {
      courseMap.set(courseId, {
        id: course.id,
        courseCode: course.courseCode,
        courseName: course.courseName,
        creditHours: course.creditHours,
        sections: [],
        assignedDirectly: false,
        enrolledStudentCount: 0,
        ungradedCount: 0,
        draftCount: 0,
        returnedCount: 0,
        awaitingDepartmentHeadCount: 0,
        approvedCount: 0,
      });
    }
    const row = section.get({ plain: true });
    courseMap.get(courseId).sections.push({
      sectionCode: row.sectionCode,
      status: row.status,
      academicYear: row.academicTerm?.academicYear ?? null,
      semester: row.academicTerm?.semester ?? null,
    });
  }

  const courseIds = [...courseMap.keys()];
  const assignedSectionIds = assignedSections.map((section) => Number(section.id));
  const enrollmentScope = [];
  if (assignedSectionIds.length) enrollmentScope.push({ courseSectionId: { [Op.in]: assignedSectionIds } });
  if (directCourseIds.length) enrollmentScope.push({ courseSectionId: null, courseId: { [Op.in]: directCourseIds } });
  const enrollments = courseIds.length && enrollmentScope.length
    ? await Enrollment.findAll({
        where: { status: "ENROLLED", [Op.or]: enrollmentScope },
        attributes: ["id", "courseId", "studentId"],
        include: [{ model: Grade, as: "grade", required: false, attributes: ["id", "gradeStatus"] }],
      })
    : [];
  let gradeCount = 0;
  for (const instance of enrollments) {
    const enrollment = instance.get({ plain: true });
    const course = courseMap.get(Number(enrollment.courseId));
    if (!course) continue;
    course.enrolledStudentCount += 1;
    if (!enrollment.grade) {
      course.ungradedCount += 1;
      continue;
    }
    gradeCount += 1;
    if (enrollment.grade.gradeStatus === "DRAFT" || enrollment.grade.gradeStatus === "PUBLISHED") course.draftCount += 1;
    if (enrollment.grade.gradeStatus === "RETURNED") course.returnedCount += 1;
    if (enrollment.grade.gradeStatus === "SENT_TO_DEPARTMENT_HEAD") course.awaitingDepartmentHeadCount += 1;
    if (enrollment.grade.gradeStatus === "APPROVED") course.approvedCount += 1;
  }

  const courses = [...courseMap.values()].sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  const studentCount = enrollments.length;
  const summary = {
    activeStudents: studentCount,
    activeCourses: courses.length,
    currentEnrollments: studentCount,
    totalGrades: gradeCount,
    activeUsers: 1,
  };
  return {
    summary,
    work: {
      role: user.role,
      identity: {
        title: "Faculty",
        scope: department?.name || "Teaching assignments",
        description: department ? `Teaching workload in ${department.name}.` : "Your assigned courses and grade-entry workload.",
      },
      faculty: {
        department: department ? { id: department.id, code: department.code, name: department.name } : null,
        currentTerm: termDetails(currentTerm),
        summary: {
          assignedCourseCount: courses.length,
          enrolledStudentCount: studentCount,
          gradesEntered: gradeCount,
          ungradedCount: courses.reduce((total, course) => total + course.ungradedCount, 0),
          returnedCount: courses.reduce((total, course) => total + course.returnedCount, 0),
          awaitingDepartmentHeadCount: courses.reduce((total, course) => total + course.awaitingDepartmentHeadCount, 0),
        },
        assignedCourses: courses,
      },
    },
  };
}

async function getStudentWork(user, currentTerm) {
  const student = await Student.findOne({
    where: { userId: user.id },
    attributes: ["id", "studentId", "firstName", "lastName", "programId", "yearLevel", "status"],
    include: [{
      model: Program,
      as: "program",
      required: false,
      attributes: ["id", "code", "name", "durationYears"],
      include: [{ model: Department, as: "department", required: false, attributes: ["id", "code", "name"] }],
    }],
  });
  if (!student) {
    return {
      summary: emptySummary(),
      work: {
        role: user.role,
        identity: { title: "Student", scope: "Student profile not linked", description: "Ask the Registrar to link your student record to this account." },
        student: { linked: false, currentTerm: termDetails(currentTerm), registrationStatus: "PROFILE_NOT_LINKED", currentCourseCount: 0 },
      },
    };
  }

  const [registration, currentCourses, currentGradeCount] = await Promise.all([
    currentTerm
      ? SemesterRegistration.findOne({ where: { studentId: student.id, academicTermId: currentTerm.id, status: "REGISTERED" }, attributes: ["id", "registeredAt", "status"] })
      : null,
    getStudentCurrentCourses(student.id, currentTerm),
    Enrollment.count({
      where: { studentId: student.id },
      include: [{ model: Grade, as: "grade", required: true, where: { gradeStatus: "APPROVED" } }],
    }),
  ]);
  const program = student.program;
  const department = program?.department || null;
  const summary = {
    activeStudents: 1,
    activeCourses: currentCourses.length,
    currentEnrollments: currentCourses.length,
    totalGrades: currentGradeCount,
    activeUsers: 1,
  };
  return {
    summary,
    work: {
      role: user.role,
      identity: {
        title: "Student",
        scope: program?.name || "Academic program not assigned",
        description: department ? `${department.name} · Year ${student.yearLevel || "not assigned"}` : "Your personal academic record and semester registration status.",
      },
      student: {
        linked: true,
        studentId: student.studentId,
        program: program ? { id: program.id, code: program.code, name: program.name, durationYears: program.durationYears } : null,
        department: department ? { id: department.id, code: department.code, name: department.name } : null,
        yearLevel: student.yearLevel,
        currentTerm: termDetails(currentTerm),
        registrationStatus: !currentTerm ? "NO_CURRENT_TERM" : registration ? "REGISTERED" : "NOT_REGISTERED",
        registeredAt: registration?.registeredAt || null,
        currentCourseCount: currentCourses.length,
        currentCourses,
        approvedCourseCount: currentGradeCount,
      },
    },
  };
}

async function getColleagueWork(user) {
  let collegeId = Number(user.collegeId);
  if ((!Number.isInteger(collegeId) || collegeId < 1) && user.departmentId) {
    const assignedDepartment = await Department.findByPk(user.departmentId, { attributes: ["collegeId"] });
    collegeId = Number(assignedDepartment?.collegeId);
  }
  if (!Number.isInteger(collegeId) || collegeId < 1) {
    return {
      summary: emptySummary(),
      work: {
        role: user.role,
        identity: { title: "COLLEAGUE DEAN", scope: "College not assigned", description: "Ask an administrator to link your COLLEAGUE DEAN account to a college." },
        colleague: { college: null, departments: [], summary: { departmentCount: 0, departmentHeadCount: 0, activeStudents: 0 } },
      },
    };
  }

  const [college, departments] = await Promise.all([
    College.findByPk(collegeId, { attributes: ["id", "code", "name"] }),
    Department.findAll({ where: { collegeId }, attributes: ["id", "code", "name", "durationYears"], order: [["name", "ASC"]] }),
  ]);
  const departmentIds = departments.map((department) => Number(department.id));
  const [programs, heads, courses] = await Promise.all([
    departmentIds.length ? Program.findAll({ where: { departmentId: { [Op.in]: departmentIds } }, attributes: ["id", "departmentId"], raw: true }) : [],
    departmentIds.length ? User.findAll({ where: { departmentId: { [Op.in]: departmentIds }, role: "DEPARTMENT_HEAD", isActive: true }, attributes: ["id", "firstName", "lastName", "departmentId"], order: [["firstName", "ASC"]] }) : [],
    departmentIds.length ? Course.findAll({ where: { departmentId: { [Op.in]: departmentIds }, status: "ACTIVE" }, attributes: ["id", "departmentId"], raw: true }) : [],
  ]);
  const programIds = programs.map((program) => Number(program.id));
  const students = programIds.length
    ? await Student.findAll({ where: { programId: { [Op.in]: programIds }, status: "ACTIVE" }, attributes: ["programId"], raw: true })
    : [];
  const deptByProgram = new Map(programs.map((program) => [Number(program.id), Number(program.departmentId)]));
  const studentsByDepartment = new Map();
  for (const student of students) {
    const departmentId = deptByProgram.get(Number(student.programId));
    if (departmentId) studentsByDepartment.set(departmentId, (studentsByDepartment.get(departmentId) || 0) + 1);
  }
  const headsByDepartment = new Map();
  for (const head of heads) {
    if (!headsByDepartment.has(Number(head.departmentId))) headsByDepartment.set(Number(head.departmentId), head);
  }
  const coursesByDepartment = new Map();
  for (const course of courses) {
    const departmentId = Number(course.departmentId);
    coursesByDepartment.set(departmentId, (coursesByDepartment.get(departmentId) || 0) + 1);
  }
  const departmentRows = departments.map((department) => {
    const id = Number(department.id);
    const head = headsByDepartment.get(id);
    return {
      id,
      code: department.code,
      name: department.name,
      durationYears: department.durationYears,
      departmentHead: head ? `${head.firstName} ${head.lastName}`.trim() : null,
      activeStudents: studentsByDepartment.get(id) || 0,
      activeCourses: coursesByDepartment.get(id) || 0,
    };
  });
  const summary = await getCollegeSummary(collegeId);
  return {
    summary,
    work: {
      role: user.role,
      identity: {
        title: "COLLEAGUE DEAN",
        scope: college?.name || "Assigned college",
        description: `Department leadership and student activity within ${college?.name || "your college"}.`,
      },
      colleague: {
        college: college ? { id: college.id, code: college.code, name: college.name } : null,
        departments: departmentRows,
        summary: {
          departmentCount: departmentRows.length,
          departmentHeadCount: heads.length,
          activeStudents: students.length,
        },
      },
    },
  };
}

async function getCollegeSummary(collegeId) {
  const scopeId = Number(collegeId);
  if (!Number.isInteger(scopeId) || scopeId <= 0) return emptySummary();
  const departments = await Department.findAll({ where: { collegeId: scopeId }, attributes: ["id"], raw: true });
  const departmentIds = departments.map((department) => Number(department.id));
  if (!departmentIds.length) return emptySummary();
  const [programs, courses] = await Promise.all([
    Program.findAll({ where: { departmentId: { [Op.in]: departmentIds } }, attributes: ["id"], raw: true }),
    Course.findAll({ where: { departmentId: { [Op.in]: departmentIds }, status: "ACTIVE" }, attributes: ["id"], raw: true }),
  ]);
  const programIds = programs.map((program) => Number(program.id));
  const courseIds = courses.map((course) => Number(course.id));
  const [activeStudents, currentEnrollments, totalGrades, activeUsers] = await Promise.all([
    programIds.length ? Student.count({ where: { programId: { [Op.in]: programIds }, status: "ACTIVE" } }) : 0,
    courseIds.length ? Enrollment.count({ where: { courseId: { [Op.in]: courseIds }, status: "ENROLLED" } }) : 0,
    courseIds.length
      ? Enrollment.count({ where: { courseId: { [Op.in]: courseIds } }, include: [{ model: Grade, as: "grade", required: true }] })
      : 0,
    User.count({ where: { isActive: true, [Op.or]: [{ collegeId: scopeId }, { departmentId: { [Op.in]: departmentIds } }] } }),
  ]);
  return { activeStudents, activeCourses: courseIds.length, currentEnrollments, totalGrades, activeUsers };
}

async function getRoleDashboardWork(user) {
  const currentTerm = await getCurrentTerm();
  let result;
  if (user.role === "ADMIN" || user.role === "REGISTRAR") result = await getUniversityWork(user.role, currentTerm);
  else if (user.role === "DEPARTMENT_HEAD") result = await getDepartmentHeadWork(user, currentTerm);
  else if (user.role === "LECTURE") result = await getFacultyWork(user, currentTerm);
  else if (user.role === "STUDENT") result = await getStudentWork(user, currentTerm);
  else if (user.role === "COLLEAGUE_DEAN") result = await getColleagueWork(user);
  else result = { summary: emptySummary(), work: { role: user.role, identity: { title: user.role || "SIMS User", scope: "Role assignment unavailable", description: "Contact your SIMS administrator if you need access to a role dashboard." } } };
  if (result.work) result.work.currentTerm = result.work.currentTerm || termDetails(currentTerm);
  return result;
}

module.exports = { getRoleDashboardWork };
