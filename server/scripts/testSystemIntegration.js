const {
  User,
  Student,
  Course,
  Enrollment,
  Grade,
  AuditLog,
  Graduation,
  College,
  Department,
  Program,
  Curriculum,
  CurriculumCourse,
  AcademicTerm,
  CourseSection,
  GradeChangeRequest
} = require("../models");

/*
|---------------------------------------------------------------------------
| SYSTEM INTEGRATION VALIDATION
|---------------------------------------------------------------------------
| Read-only validation of the major SIMS modules and relationships.
| This script does NOT create, update, or delete any database records.
|--------------------------------------------------------------------------- 
*/

let passed = 0;
let failed = 0;
let warnings = 0;

/* =========================================================
   OUTPUT HELPERS
========================================================= */

function section(title) {
  console.log("");
  console.log("========================================");
  console.log(` ${title}`);
  console.log("========================================");
}

function pass(message) {
  passed += 1;
  console.log(`✅ PASS: ${message}`);
}

function fail(message) {
  failed += 1;
  console.log(`❌ FAIL: ${message}`);
}

function warn(message) {
  warnings += 1;
  console.log(`⚠️  WARN: ${message}`);
}

/* =========================================================
   SAFE COUNT
========================================================= */

async function countModel(model, name) {
  try {
    const count = await model.count();
    console.log(`${name}: ${count}`);
    return count;
  } catch (error) {
    fail(`${name} could not be read: ${error.message}`);
    return null;
  }
}

/* =========================================================
   VALIDATE USERS
========================================================= */

async function validateUsers() {
  section("USER MANAGEMENT");

  const users = await User.findAll({
    attributes: [
      "id",
      "email",
      "role",
      "isActive"
    ],
    order: [["id", "ASC"]]
  });

  const allowedRoles = [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE",
    "STUDENT",
    "COLLEAGUE_DEAN"
  ];

  if (users.length > 0) {
    pass(`Users table contains ${users.length} account(s).`);
  } else {
    warn("No users exist.");
  }

  const invalidRoles = users.filter(
    (user) =>
      !allowedRoles.includes(user.role)
  );

  if (invalidRoles.length === 0) {
    pass("All user roles are valid.");
  } else {
    fail(
      `Found ${invalidRoles.length} user(s) with invalid roles.`
    );
  }

  const duplicateEmails = [];

  const emailMap = new Map();

  for (const user of users) {
    const email =
      String(user.email || "")
        .trim()
        .toLowerCase();

    if (!email) {
      fail(`User #${user.id} has an empty email.`);
      continue;
    }

    if (emailMap.has(email)) {
      duplicateEmails.push(email);
    } else {
      emailMap.set(email, user.id);
    }
  }

  if (duplicateEmails.length === 0) {
    pass("User email addresses are unique.");
  } else {
    fail(
      `Duplicate user email(s): ${[
        ...new Set(duplicateEmails)
      ].join(", ")}`
    );
  }

  return users;
}

/* =========================================================
   VALIDATE STUDENTS
========================================================= */

async function validateStudents(users) {
  section("STUDENT MANAGEMENT");

  const students = await Student.findAll({
    attributes: [
      "id",
      "userId",
      "studentId",
      "firstName",
      "lastName",
      "email",
      "programId",
      "curriculumId",
      "status"
    ],
    order: [["id", "ASC"]]
  });

  if (students.length > 0) {
    pass(
      `Students table contains ${students.length} student profile(s).`
    );
  } else {
    warn("No student profiles exist.");
  }

  const studentIdMap = new Map();
  const duplicateStudentIds = [];

  for (const student of students) {
    const studentId =
      String(student.studentId || "")
        .trim();

    if (!studentId) {
      fail(
        `Student database record #${student.id} has no studentId.`
      );
      continue;
    }

    if (studentIdMap.has(studentId)) {
      duplicateStudentIds.push(studentId);
    } else {
      studentIdMap.set(
        studentId,
        student.id
      );
    }
  }

  if (duplicateStudentIds.length === 0) {
    pass("Student IDs are unique.");
  } else {
    fail(
      `Duplicate student ID(s): ${[
        ...new Set(duplicateStudentIds)
      ].join(", ")}`
    );
  }

  /* -------------------------------------------------------
     USER ↔ STUDENT LINK
  ------------------------------------------------------- */

  const usersById = new Map(
    users.map((user) => [
      Number(user.id),
      user
    ])
  );

  const linkedStudentUsers =
    students.filter(
      (student) =>
        student.userId !== null &&
        student.userId !== undefined
    );

  const orphanStudentLinks =
    linkedStudentUsers.filter(
      (student) =>
        !usersById.has(
          Number(student.userId)
        )
    );

  if (orphanStudentLinks.length === 0) {
    pass(
      "All non-null student user links point to existing users."
    );
  } else {
    fail(
      `${orphanStudentLinks.length} student profile(s) reference missing user accounts.`
    );
  }

  const studentUsers =
    users.filter(
      (user) =>
        user.role === "STUDENT"
    );

  const studentProfileUserIds =
    new Set(
      linkedStudentUsers.map(
        (student) =>
          Number(student.userId)
      )
    );

  const unlinkedStudentUsers =
    studentUsers.filter(
      (user) =>
        !studentProfileUserIds.has(
          Number(user.id)
        )
    );

  if (
    unlinkedStudentUsers.length === 0
  ) {
    pass(
      "Every STUDENT user has a linked student profile."
    );
  } else {
    fail(
      `${unlinkedStudentUsers.length} STUDENT account(s) have no linked student profile: ${unlinkedStudentUsers
        .map(
          (user) =>
            `${user.id}:${user.email}`
        )
        .join(", ")}`
    );
  }

  return students;
}

/* =========================================================
   VALIDATE ACADEMIC STRUCTURE
========================================================= */

async function validateAcademicStructure() {
  section("ACADEMIC STRUCTURE");

  const colleges =
    await College.findAll();

  const departments =
    await Department.findAll();

  const programs =
    await Program.findAll();

  const curricula =
    await Curriculum.findAll();

  const curriculumCourses =
    await CurriculumCourse.findAll();

  console.log(
    `Colleges: ${colleges.length}`
  );

  console.log(
    `Departments: ${departments.length}`
  );

  console.log(
    `Programs: ${programs.length}`
  );

  console.log(
    `Curricula: ${curricula.length}`
  );

  console.log(
    `Curriculum Courses: ${curriculumCourses.length}`
  );

  /* -------------------------------------------------------
     DEPARTMENT → COLLEGE
  ------------------------------------------------------- */

  const collegeIds =
    new Set(
      colleges.map(
        (college) =>
          Number(college.id)
      )
    );

  const orphanDepartments =
    departments.filter(
      (department) =>
        !collegeIds.has(
          Number(
            department.collegeId
          )
        )
    );

  if (
    orphanDepartments.length === 0
  ) {
    pass(
      "All departments reference existing colleges."
    );
  } else {
    fail(
      `${orphanDepartments.length} department(s) have invalid college references.`
    );
  }

  /* -------------------------------------------------------
     PROGRAM → DEPARTMENT
  ------------------------------------------------------- */

  const departmentIds =
    new Set(
      departments.map(
        (department) =>
          Number(department.id)
      )
    );

  const orphanPrograms =
    programs.filter(
      (program) =>
        !departmentIds.has(
          Number(
            program.departmentId
          )
        )
    );

  if (
    orphanPrograms.length === 0
  ) {
    pass(
      "All programs reference existing departments."
    );
  } else {
    fail(
      `${orphanPrograms.length} program(s) have invalid department references.`
    );
  }

  /* -------------------------------------------------------
     CURRICULUM → PROGRAM
  ------------------------------------------------------- */

  const programIds =
    new Set(
      programs.map(
        (program) =>
          Number(program.id)
      )
    );

  const orphanCurricula =
    curricula.filter(
      (curriculum) =>
        !programIds.has(
          Number(
            curriculum.programId
          )
        )
    );

  if (
    orphanCurricula.length === 0
  ) {
    pass(
      "All curricula reference existing programs."
    );
  } else {
    fail(
      `${orphanCurricula.length} curriculum/curricula have invalid program references.`
    );
  }

  /* -------------------------------------------------------
     CURRICULUM COURSE → CURRICULUM
  ------------------------------------------------------- */

  const curriculumIds =
    new Set(
      curricula.map(
        (curriculum) =>
          Number(curriculum.id)
      )
    );

  const orphanCurriculumCourses =
    curriculumCourses.filter(
      (item) =>
        !curriculumIds.has(
          Number(
            item.curriculumId
          )
        )
    );

  if (
    orphanCurriculumCourses.length === 0
  ) {
    pass(
      "All curriculum-course records reference existing curricula."
    );
  } else {
    fail(
      `${orphanCurriculumCourses.length} curriculum-course record(s) have invalid curriculum references.`
    );
  }

  /* -------------------------------------------------------
     CURRICULUM COURSE → COURSE
  ------------------------------------------------------- */

  const courses =
    await Course.findAll({
      attributes: ["id"]
    });

  const courseIds =
    new Set(
      courses.map(
        (course) =>
          Number(course.id)
      )
    );

  const orphanCourseLinks =
    curriculumCourses.filter(
      (item) =>
        !courseIds.has(
          Number(
            item.courseId
          )
        )
    );

  if (
    orphanCourseLinks.length === 0
  ) {
    pass(
      "All curriculum-course records reference existing courses."
    );
  } else {
    fail(
      `${orphanCourseLinks.length} curriculum-course record(s) have invalid course references.`
    );
  }

  return {
    colleges,
    departments,
    programs,
    curricula,
    curriculumCourses,
    courses
  };
}

/* =========================================================
   VALIDATE COURSE / SECTION STRUCTURE
========================================================= */

async function validateCourses() {
  section("COURSES AND COURSE SECTIONS");

  const courses =
    await Course.findAll({
      attributes: [
        "id",
        "courseCode",
        "courseName",
        "creditHours",
        "credits",
        "facultyId",
        "status"
      ]
    });

  const sections =
    await CourseSection.findAll({
      attributes: [
        "id",
        "courseId",
        "facultyId",
        "academicTermId"
      ]
    });

  console.log(
    `Courses: ${courses.length}`
  );

  console.log(
    `Course Sections: ${sections.length}`
  );

  const courseIds =
    new Set(
      courses.map(
        (course) =>
          Number(course.id)
      )
    );

  const orphanSections =
    sections.filter(
      (section) =>
        !courseIds.has(
          Number(section.courseId)
        )
    );

  if (
    orphanSections.length === 0
  ) {
    pass(
      "All course sections reference existing courses."
    );
  } else {
    fail(
      `${orphanSections.length} course section(s) reference missing courses.`
    );
  }

  const invalidCredits =
    courses.filter(
      (course) => {
        const credits =
          Number(
            course.credits ??
              course.creditHours ??
              0
          );

        return (
          !Number.isFinite(
            credits
          ) ||
          credits < 0
        );
      }
    );

  if (
    invalidCredits.length === 0
  ) {
    pass(
      "Course credit values are valid."
    );
  } else {
    fail(
      `${invalidCredits.length} course(s) have invalid credit values.`
    );
  }

  return {
    courses,
    sections
  };
}

/* =========================================================
   VALIDATE ENROLLMENTS
========================================================= */

async function validateEnrollments() {
  section("REGISTRATION / ENROLLMENTS");

  const enrollments =
    await Enrollment.findAll({
      attributes: [
        "id",
        "studentId",
        "courseId",
        "courseSectionId"
      ]
    });

  const students =
    await Student.findAll({
      attributes: ["id"]
    });

  const courses =
    await Course.findAll({
      attributes: ["id"]
    });

  const studentIds =
    new Set(
      students.map(
        (student) =>
          Number(student.id)
      )
    );

  const courseIds =
    new Set(
      courses.map(
        (course) =>
          Number(course.id)
      )
    );

  console.log(
    `Enrollments: ${enrollments.length}`
  );

  const orphanStudentEnrollments =
    enrollments.filter(
      (enrollment) =>
        !studentIds.has(
          Number(
            enrollment.studentId
          )
        )
    );

  const orphanCourseEnrollments =
    enrollments.filter(
      (enrollment) =>
        !courseIds.has(
          Number(
            enrollment.courseId
          )
        )
    );

  if (
    orphanStudentEnrollments.length === 0
  ) {
    pass(
      "All enrollments reference existing students."
    );
  } else {
    fail(
      `${orphanStudentEnrollments.length} enrollment(s) reference missing students.`
    );
  }

  if (
    orphanCourseEnrollments.length === 0
  ) {
    pass(
      "All enrollments reference existing courses."
    );
  } else {
    fail(
      `${orphanCourseEnrollments.length} enrollment(s) reference missing courses.`
    );
  }

  return enrollments;
}

/* =========================================================
   VALIDATE GRADES
========================================================= */

async function validateGrades() {
  section("GRADE MANAGEMENT");

  const grades =
    await Grade.findAll({
      attributes: [
        "id",
        "enrollmentId",
        "facultyId"
      ]
    });

  const enrollments =
    await Enrollment.findAll({
      attributes: ["id"]
    });

  const enrollmentIds =
    new Set(
      enrollments.map(
        (enrollment) =>
          Number(enrollment.id)
      )
    );

  console.log(
    `Grades: ${grades.length}`
  );

  const orphanGrades =
    grades.filter(
      (grade) =>
        !enrollmentIds.has(
          Number(
            grade.enrollmentId
          )
        )
    );

  if (
    orphanGrades.length === 0
  ) {
    pass(
      "All grades reference existing enrollments."
    );
  } else {
    fail(
      `${orphanGrades.length} grade(s) reference missing enrollments.`
    );
  }

  return grades;
}

/* =========================================================
   VALIDATE ACADEMIC TERMS
========================================================= */

async function validateAcademicTerms() {
  section("ACADEMIC TERMS");

  const terms =
    await AcademicTerm.findAll();

  console.log(
    `Academic Terms: ${terms.length}`
  );

  if (terms.length === 0) {
    warn(
      "No academic terms exist."
    );
    return terms;
  }

  pass(
    "Academic term records are available."
  );

  return terms;
}

/* =========================================================
   VALIDATE GRADE GOVERNANCE
========================================================= */

async function validateGradeGovernance() {
  section("GRADE GOVERNANCE");

  const requests =
    await GradeChangeRequest.findAll({
      attributes: [
        "id",
        "gradeId",
        "enrollmentId",
        "requestedBy",
        "reviewedBy"
      ]
    });

  const grades =
    await Grade.findAll({
      attributes: ["id"]
    });

  const enrollments =
    await Enrollment.findAll({
      attributes: ["id"]
    });

  const gradeIds =
    new Set(
      grades.map(
        (grade) =>
          Number(grade.id)
      )
    );

  const enrollmentIds =
    new Set(
      enrollments.map(
        (enrollment) =>
          Number(
            enrollment.id
          )
      )
    );

  console.log(
    `Grade Change Requests: ${requests.length}`
  );

  const invalidGradeRequests =
    requests.filter(
      (request) =>
        !gradeIds.has(
          Number(
            request.gradeId
          )
        )
    );

  const invalidEnrollmentRequests =
    requests.filter(
      (request) =>
        !enrollmentIds.has(
          Number(
            request.enrollmentId
          )
        )
    );

  if (
    invalidGradeRequests.length === 0
  ) {
    pass(
      "All grade change requests reference valid grades."
    );
  } else {
    fail(
      `${invalidGradeRequests.length} grade change request(s) reference missing grades.`
    );
  }

  if (
    invalidEnrollmentRequests.length === 0
  ) {
    pass(
      "All grade change requests reference valid enrollments."
    );
  } else {
    fail(
      `${invalidEnrollmentRequests.length} grade change request(s) reference missing enrollments.`
    );
  }

  return requests;
}

/* =========================================================
   VALIDATE GRADUATION
========================================================= */

async function validateGraduation() {
  section("GRADUATION");

  const graduations =
    await Graduation.findAll({
      attributes: [
        "id",
        "studentId",
        "curriculumId",
        "status",
        "eligible"
      ]
    });

  const students =
    await Student.findAll({
      attributes: ["id"]
    });

  const curricula =
    await Curriculum.findAll({
      attributes: ["id"]
    });

  const studentIds =
    new Set(
      students.map(
        (student) =>
          Number(student.id)
      )
    );

  const curriculumIds =
    new Set(
      curricula.map(
        (curriculum) =>
          Number(
            curriculum.id
          )
      )
    );

  console.log(
    `Graduation records: ${graduations.length}`
  );

  const invalidStudents =
    graduations.filter(
      (graduation) =>
        !studentIds.has(
          Number(
            graduation.studentId
          )
        )
    );

  const invalidCurricula =
    graduations.filter(
      (graduation) =>
        !curriculumIds.has(
          Number(
            graduation.curriculumId
          )
        )
    );

  if (
    invalidStudents.length === 0
  ) {
    pass(
      "All graduation records reference existing students."
    );
  } else {
    fail(
      `${invalidStudents.length} graduation record(s) reference missing students.`
    );
  }

  if (
    invalidCurricula.length === 0
  ) {
    pass(
      "All graduation records reference existing curricula."
    );
  } else {
    fail(
      `${invalidCurricula.length} graduation record(s) reference missing curricula.`
    );
  }

  return graduations;
}

/* =========================================================
   VALIDATE AUDIT LOGS
========================================================= */

async function validateAuditLogs() {
  section("AUDIT LOGGING");

  const logs =
    await AuditLog.findAll({
      attributes: [
        "id",
        "userId",
        "role",
        "action",
        "entityType",
        "entityId",
        "description",
        "method",
        "endpoint",
        "statusCode",
        "ipAddress",
        "createdAt"
      ],
      order: [
        ["createdAt", "DESC"]
      ],
      limit: 50
    });

  console.log(
    `Recent audit records checked: ${logs.length}`
  );

  if (logs.length === 0) {
    warn(
      "No audit records currently exist."
    );
    return logs;
  }

  const invalidActions =
    logs.filter(
      (log) =>
        !String(
          log.action || ""
        ).trim()
    );

  const invalidEntities =
    logs.filter(
      (log) =>
        !String(
          log.entityType || ""
        ).trim()
    );

  const invalidMethods =
    logs.filter(
      (log) =>
        !String(
          log.method || ""
        ).trim()
    );

  if (
    invalidActions.length === 0
  ) {
    pass(
      "Recent audit records contain actions."
    );
  } else {
    fail(
      `${invalidActions.length} audit record(s) have missing actions.`
    );
  }

  if (
    invalidEntities.length === 0
  ) {
    pass(
      "Recent audit records contain entity types."
    );
  } else {
    fail(
      `${invalidEntities.length} audit record(s) have missing entity types.`
    );
  }

  if (
    invalidMethods.length === 0
  ) {
    pass(
      "Recent audit records contain HTTP methods."
    );
  } else {
    fail(
      `${invalidMethods.length} audit record(s) have missing methods.`
    );
  }

  return logs;
}

/* =========================================================
   TABLE COUNTS
========================================================= */

async function showTableCounts() {
  section("DATABASE SUMMARY");

  await countModel(
    User,
    "Users"
  );

  await countModel(
    Student,
    "Students"
  );

  await countModel(
    Course,
    "Courses"
  );

  await countModel(
    CourseSection,
    "Course Sections"
  );

  await countModel(
    Enrollment,
    "Enrollments"
  );

  await countModel(
    Grade,
    "Grades"
  );

  await countModel(
    GradeChangeRequest,
    "Grade Change Requests"
  );

  await countModel(
    College,
    "Colleges"
  );

  await countModel(
    Department,
    "Departments"
  );

  await countModel(
    Program,
    "Programs"
  );

  await countModel(
    Curriculum,
    "Curricula"
  );

  await countModel(
    CurriculumCourse,
    "Curriculum Courses"
  );

  await countModel(
    Graduation,
    "Graduations"
  );

  await countModel(
    AuditLog,
    "Audit Logs"
  );
}

/* =========================================================
   MAIN
========================================================= */

async function main() {
  try {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " SIMS SYSTEM INTEGRATION VALIDATION"
    );
    console.log(
      "========================================"
    );

    console.log(
      "Mode: READ-ONLY"
    );

    await showTableCounts();

    const users =
      await validateUsers();

    await validateStudents(
      users
    );

    await validateAcademicStructure();

    await validateCourses();

    await validateEnrollments();

    await validateGrades();

    await validateAcademicTerms();

    await validateGradeGovernance();

    await validateGraduation();

    await validateAuditLogs();

    section("FINAL RESULT");

    console.log(
      `Passed : ${passed}`
    );

    console.log(
      `Failed : ${failed}`
    );

    console.log(
      `Warnings : ${warnings}`
    );

    console.log("");

    if (failed === 0) {
      console.log(
        "✅ SIMS integration validation completed successfully."
      );

      if (warnings > 0) {
        console.log(
          "⚠️  Review the warnings above."
        );
      }
    } else {
      console.log(
        "❌ SIMS integration validation found problems."
      );
    }

    console.log(
      "========================================"
    );
  } catch (error) {
    console.error("");
    console.error(
      "SYSTEM INTEGRATION TEST ERROR:"
    );
    console.error(
      error
    );

    process.exitCode = 1;
  } finally {
    /*
     * Close the Sequelize connection.
     */
    try {
      await User.sequelize.close();
    } catch {
      // Connection may already be closed.
    }
  }
}

main();