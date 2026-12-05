const path = require("path");

require("dotenv").config({
  path: path.resolve(__dirname, ".env"),
});

const express = require("express");
const cors = require("cors");

const courseSlipRoutes =
  require("./routes/courseSlipRoutes");

const authRoutes =
  require("./routes/authRoutes");

const userRoutes =
  require("./routes/userRoutes");

const studentRoutes =
  require("./routes/studentRoutes");

const courseRoutes =
  require("./routes/courseRoutes");
const courseSectionRoutes =
  require("./routes/courseSectionRoutes");


const enrollmentRoutes =
  require("./routes/enrollmentRoutes");

const departmentProfileRoutes =
  require("./routes/departmentProfileRoutes");

/*
|--------------------------------------------------------------------------
| DEPARTMENTS
|--------------------------------------------------------------------------
*/

const departmentRoutes =
  require("./routes/departmentRoutes");

const collegeDepartmentHeadRoutes =
  require("./routes/collegeDepartmentHeadRoutes");

/*
|--------------------------------------------------------------------------
| LECTURE
|--------------------------------------------------------------------------
*/

const facultyRoutes =
  require("./routes/facultyRoutes");

/*
|--------------------------------------------------------------------------
| LECTURE ASSIGNMENTS
|--------------------------------------------------------------------------
*/

const facultyAssignmentRoutes =
  require("./routes/facultyAssignmentRoutes");

/*
|--------------------------------------------------------------------------
| Freshman Registration
|--------------------------------------------------------------------------
*/

const freshmanRegistrationRoutes =
  require("./routes/freshmanRegistrationRoutes");

/*
|--------------------------------------------------------------------------
| Freshman Eligibility Import
|--------------------------------------------------------------------------
*/

const freshmanEligibilityImportRoutes =
  require("./routes/freshmanEligibilityImportRoutes");

const registrationRoutes =
  require("./routes/registrationRoutes");

const gradeRoutes =
  require("./routes/gradeRoutes");

const gradeGovernanceRoutes =
  require("./routes/gradeGovernanceRoutes");

const messageRoutes =
  require("./routes/messageRoutes");

const transcriptRoutes =
  require("./routes/transcriptRoutes");

const dashboardRoutes =
  require("./routes/dashboardRoutes");

const reportRoutes =
  require("./routes/reportRoutes");

const auditRoutes =
  require("./routes/auditRoutes");

const academicTermRoutes =
  require("./routes/academicTermRoutes");

const academicStructureRoutes =
  require("./routes/academicStructureRoutes");

const studentAcademicRoutes =
  require("./routes/studentAcademicRoutes");

const graduationRoutes =
  require("./routes/graduationRoutes");

const gpaRecordRoutes =
  require("./routes/gpaRecordRoutes");

const auditMiddleware =
  require("./middleware/auditMiddleware");

const { sequelize } =
  require("./models");

const {
  ensureGeneralDepartment,
} = require("./services/generalDepartmentService");

const app = express();

const PORT =
  Number(process.env.PORT) || 5000;

/*
|--------------------------------------------------------------------------
| CORS
|--------------------------------------------------------------------------
*/

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:5174",
      "http://127.0.0.1:5174",
    ],

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],

    credentials: true,
  })
);

/*
|--------------------------------------------------------------------------
| Body Parsers
|--------------------------------------------------------------------------
*/

app.use(
  express.json({
    limit: "2mb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "2mb",
  })
);

/*
|--------------------------------------------------------------------------
| ROOT
|--------------------------------------------------------------------------
*/

app.get("/", (req, res) => {
  res.status(200).json({
    message:
      "Student Information Management System API",

    status:
      "Server is running",

    version:
      "1.0.0",

    university:
      "Mekdela Amba University",

    timestamp:
      new Date().toISOString(),
  });
});

/*
|--------------------------------------------------------------------------
| HEALTH CHECK
|--------------------------------------------------------------------------
*/

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "OK",

    message:
      "SIMS backend is healthy",

    port: PORT,

    timestamp:
      new Date().toISOString(),
  });
});

/*
|--------------------------------------------------------------------------
| AUDIT MIDDLEWARE
|--------------------------------------------------------------------------
|
| Keep this BEFORE protected API routes.
|
*/

app.use(auditMiddleware);

/*
|--------------------------------------------------------------------------
| DEPARTMENT PROFILE
|--------------------------------------------------------------------------
*/

app.use(
  "/api/department-profile",
  departmentProfileRoutes
);

/*
|--------------------------------------------------------------------------
| DEPARTMENTS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/departments",
  departmentRoutes
);

app.use(
  "/api/college/department-head-management",
  collegeDepartmentHeadRoutes
);

/*
|--------------------------------------------------------------------------
| AUTHENTICATION
|--------------------------------------------------------------------------
*/

app.use(
  "/api/auth",
  authRoutes
);

/*
|--------------------------------------------------------------------------
| USERS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/users",
  userRoutes
);

/*
|--------------------------------------------------------------------------
| LECTURE
|--------------------------------------------------------------------------
*/

app.use(
  "/api/faculty",
  facultyRoutes
);

/*
|--------------------------------------------------------------------------
| LECTURE ASSIGNMENTS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/faculty-assignments",
  facultyAssignmentRoutes
);

/*
|--------------------------------------------------------------------------
| COURSE SLIPS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/course-slips",
  courseSlipRoutes
);

/*
|--------------------------------------------------------------------------
| STUDENTS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/students",
  studentRoutes
);

/*
|--------------------------------------------------------------------------
| COURSES
|--------------------------------------------------------------------------
*/

app.use(
  "/api/courses",
  courseRoutes
);
/*
|--------------------------------------------------------------------------
| LEGACY COURSE-SECTION COMPATIBILITY
|--------------------------------------------------------------------------
| The dedicated Course Sections UI/module is removed. This read/write
| compatibility route remains mounted only so existing registrations,
| grades, and historical records can be served without a breaking migration.
| No navigation item or client management surface depends on it.
*/
app.use(
  "/api/course-sections",
  courseSectionRoutes
);

/*
|--------------------------------------------------------------------------
| ENROLLMENTS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/enrollments",
  enrollmentRoutes
);

/*
|--------------------------------------------------------------------------
| FRESHMAN REGISTRATION
|--------------------------------------------------------------------------
*/

app.use(
  "/api/freshman",
  freshmanRegistrationRoutes
);

/*
|--------------------------------------------------------------------------
| FRESHMAN ELIGIBILITY IMPORT
|--------------------------------------------------------------------------
*/

app.use(
  "/api/freshman-eligibility",
  freshmanEligibilityImportRoutes
);

/*
|--------------------------------------------------------------------------
| GENERAL REGISTRATION
|--------------------------------------------------------------------------
*/

app.use(
  "/api/registrations",
  registrationRoutes
);

/*
|--------------------------------------------------------------------------
| GRADES
|--------------------------------------------------------------------------
*/

app.use(
  "/api/grades",
  gradeRoutes
);

/*
|--------------------------------------------------------------------------
| GRADE GOVERNANCE
|--------------------------------------------------------------------------
*/

app.use(
  "/api/grade-governance",
  gradeGovernanceRoutes
);

app.use(
  "/api/messages",
  messageRoutes
);

/*
|--------------------------------------------------------------------------
| TRANSCRIPTS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/transcripts",
  transcriptRoutes
);

/*
|--------------------------------------------------------------------------
| DASHBOARD
|--------------------------------------------------------------------------
*/

app.use(
  "/api/dashboard",
  dashboardRoutes
);

/*
|--------------------------------------------------------------------------
| REPORTS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/reports",
  reportRoutes
);

/*
|--------------------------------------------------------------------------
| AUDIT LOGS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/audit-logs",
  auditRoutes
);

/*
|--------------------------------------------------------------------------
| GRADUATION
|--------------------------------------------------------------------------
*/

app.use(
  "/api/graduation",
  graduationRoutes
);

/*
|--------------------------------------------------------------------------
| GPA RECORDS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/gpa-records",
  gpaRecordRoutes
);

/*
|--------------------------------------------------------------------------
| ACADEMIC TERMS
|--------------------------------------------------------------------------
*/

app.use(
  "/api/academic-terms",
  academicTermRoutes
);

/*
|--------------------------------------------------------------------------
| ACADEMIC STRUCTURE
|--------------------------------------------------------------------------
*/

app.use(
  "/api/academic-structure",
  academicStructureRoutes
);

/*
|--------------------------------------------------------------------------
| STUDENT ACADEMIC
|--------------------------------------------------------------------------
*/

app.use(
  "/api/student-academic",
  studentAcademicRoutes
);

/*
|--------------------------------------------------------------------------
| 404 HANDLER
|--------------------------------------------------------------------------
*/

app.use((req, res) => {
  res.status(404).json({
    success: false,

    message:
      "API endpoint not found.",

    method:
      req.method,

    path:
      req.originalUrl,
  });
});

/*
|--------------------------------------------------------------------------
| GLOBAL ERROR HANDLER
|--------------------------------------------------------------------------
*/

app.use(
  (err, req, res, next) => {
    console.error(
      "Server error:",
      err
    );

    const statusCode =
      Number(err.statusCode) || 500;

    res.status(statusCode).json({
      success: false,

      message:
        err.message ||
        "Internal server error.",
    });
  }
);

/*
|--------------------------------------------------------------------------
| START SERVER
|--------------------------------------------------------------------------
*/

async function startServer() {
  try {
    await sequelize.authenticate();

    console.log(
      "Database connected successfully."
    );
    const [userRoleEnumTypes] = await sequelize.query(`
      SELECT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_users_role') AS present
    `);
    if (userRoleEnumTypes?.[0]?.present) {
      await sequelize.query(`ALTER TYPE "enum_users_role" ADD VALUE IF NOT EXISTS 'COLLEAGUE_DEAN'`);
      await sequelize.query(`ALTER TYPE "enum_users_role" ADD VALUE IF NOT EXISTS 'LECTURE'`);
    }
    await sequelize.query(`
      ALTER TABLE IF EXISTS users
        ADD COLUMN IF NOT EXISTS "collegeId" INTEGER
    `);
    await sequelize.query(`
      ALTER TABLE IF EXISTS students
        ADD COLUMN IF NOT EXISTS "degreeLevel" VARCHAR(20)
    `);

    await sequelize.query(`
      ALTER TABLE IF EXISTS academic_terms
        ADD COLUMN IF NOT EXISTS "penaltyRegistrationStart" DATE,
        ADD COLUMN IF NOT EXISTS "penaltyRegistrationEnd" DATE
    `);
    await sequelize.query(`
      ALTER TABLE freshman_applications
        ADD COLUMN IF NOT EXISTS "isLateRegistration" BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS "daysLate" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "penaltyAmount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "penaltyStatus" VARCHAR(20) NOT NULL DEFAULT 'UNPAID'
    `);

    await sequelize.query(`
      ALTER TABLE IF EXISTS "CourseSlipBatches"
        ADD COLUMN IF NOT EXISTS "generalCreditHours" INTEGER NOT NULL DEFAULT 0
    `);

    await sequelize.query(`
      ALTER TABLE IF EXISTS grades
        ADD COLUMN IF NOT EXISTS "midExam" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "quiz" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "finalExam" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "labExam" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "midExamWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "quizWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "finalExamWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "labExamWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "assignment" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "assignmentWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "isLocked" BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS "lockedAt" TIMESTAMP WITH TIME ZONE,
        ADD COLUMN IF NOT EXISTS "lockedBy" INTEGER
    `);

    await sequelize.query(`
      ALTER TABLE IF EXISTS courses
        ADD COLUMN IF NOT EXISTS "midExamWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "quizWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "finalExamWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "labExamWeight" DECIMAL(5, 2),
        ADD COLUMN IF NOT EXISTS "assignmentWeight" DECIMAL(5, 2)
    `);

    await sequelize.query(`
      ALTER TABLE IF EXISTS freshman_progressions
        ADD COLUMN IF NOT EXISTS "preferredDepartmentIds" JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS "allocatedDepartmentId" INTEGER,
        ADD COLUMN IF NOT EXISTS "allocationRank" INTEGER,
        ADD COLUMN IF NOT EXISTS "allocationCohortAcademicYear" VARCHAR(40),
        ADD COLUMN IF NOT EXISTS "allocationRunAt" TIMESTAMP WITH TIME ZONE
    `);

    await sequelize.sync({
      alter: false,
    });
    // Backfill older freshman-linked Student records that were created before
    // freshman registration assigned Year 1 automatically.
    await sequelize.query(`
      UPDATE students s
      SET "yearLevel" = 1
      FROM freshman_applications fa
      WHERE fa."userId" = s."userid"
        AND fa."status" IN ('Pending', 'Approved')
        AND (s."yearLevel" IS NULL OR s."yearLevel" < 1)
    `);
    await sequelize.query(`
      UPDATE students s
      SET "degreeLevel" = 'BACHELOR'
      FROM freshman_applications fa
      WHERE fa."userId" = s."userid"
        AND fa."status" = 'Approved'
        AND s."degreeLevel" IS NULL
        AND s."programId" IS NULL
    `);
    await sequelize.query(`
      ALTER TABLE students
        ADD COLUMN IF NOT EXISTS "departmentProgram" VARCHAR(200);
    `);
    await sequelize.query(`
      ALTER TABLE departments
        ADD COLUMN IF NOT EXISTS "program" VARCHAR(200),
        ADD COLUMN IF NOT EXISTS "durationYears" INTEGER;
      UPDATE departments d
      SET "durationYears" = COALESCE(
        (SELECT MAX(p."durationYears") FROM programs p WHERE p."departmentId" = d.id),
        4
      )
      WHERE d."durationYears" IS NULL;
      ALTER TABLE departments
        ALTER COLUMN "durationYears" SET DEFAULT 4,
        ALTER COLUMN "durationYears" SET NOT NULL;
      UPDATE students s
      SET "departmentProgram" = d."program"
      FROM users u
      JOIN departments d ON d.id = u."departmentId"
      WHERE s."userid" = u.id
        AND s."departmentProgram" IS NULL
        AND d."program" IS NOT NULL;
    `);

    // Migrate old FACULTY values to LECTURE and legacy COLLEAGUE/COLLEGE roles
    // to COLLEAGUE_DEAN while preserving college scope.
    await sequelize.query(`
      UPDATE users u
      SET "collegeId" = d."collegeId"
      FROM departments d
      WHERE u.role::text IN ('COLLEAGUE', 'COLLEAGUE_DEAN', 'COLLEGE')
        AND u."collegeId" IS NULL
        AND u."departmentId" = d.id
        AND d."collegeId" IS NOT NULL
    `);
    await sequelize.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_enum e ON e.enumtypid = t.oid
          WHERE t.typname = 'enum_users_role'
            AND e.enumlabel IN ('FACULTY', 'COLLEAGUE', 'COLLEGE')
        ) THEN
          ALTER TABLE users ALTER COLUMN role DROP DEFAULT;
          CREATE TYPE enum_users_role_replacement AS ENUM (
            'ADMIN', 'REGISTRAR', 'DEPARTMENT_HEAD', 'LECTURE', 'STUDENT', 'COLLEAGUE_DEAN'
          );
          ALTER TABLE users
            ALTER COLUMN role TYPE enum_users_role_replacement
            USING CASE role::text
              WHEN 'FACULTY' THEN 'LECTURE'
              WHEN 'COLLEAGUE' THEN 'COLLEAGUE_DEAN'
              WHEN 'COLLEGE' THEN 'COLLEAGUE_DEAN'
              ELSE role::text
            END::enum_users_role_replacement;
          DROP TYPE enum_users_role;
          ALTER TYPE enum_users_role_replacement RENAME TO enum_users_role;
          ALTER TABLE users ALTER COLUMN role SET DEFAULT 'STUDENT';
        END IF;
      END $$;
    `);

    await sequelize.query(`
      DO $$
      BEGIN
        IF to_regclass('public.users') IS NOT NULL
          AND to_regclass('public.colleges') IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname IN ('users_college_id_fkey', 'users_collegeId_fkey')) THEN
          ALTER TABLE users
            ADD CONSTRAINT users_college_id_fkey
            FOREIGN KEY ("collegeId") REFERENCES colleges(id)
            ON UPDATE CASCADE ON DELETE SET NULL;
        END IF;
      END $$;
    `);
    await sequelize.query(`CREATE INDEX IF NOT EXISTS idx_users_college_id ON users ("collegeId")`);

    await sequelize.query(`
      UPDATE departments d
      SET "headName" = CONCAT_WS(' ', u."firstName", u."lastName")
      FROM users u
      WHERE u."departmentId" = d.id AND u.role = 'DEPARTMENT_HEAD'
    `);
    await sequelize.query(`
      UPDATE departments d
      SET "headName" = NULL
      WHERE NOT EXISTS (
        SELECT 1 FROM users u WHERE u."departmentId" = d.id AND u.role = 'DEPARTMENT_HEAD'
      )
    `);
    await ensureGeneralDepartment();

    console.log(
      "Database tables synchronized."
    );

    app.listen(
      PORT,
      () => {
        console.log(
          "========================================"
        );

        console.log(
          " Student Information Management System"
        );

        console.log(
          "========================================"
        );

        console.log(
          `SIMS server running on http://localhost:${PORT}`
        );

        console.log(
          `Health: http://localhost:${PORT}/api/health`
        );

        console.log(
          `Auth: http://localhost:${PORT}/api/auth`
        );

        console.log(
          `Users: http://localhost:${PORT}/api/users`
        );

        console.log(
          `Departments: http://localhost:${PORT}/api/departments`
        );

        console.log(
          `Faculty: http://localhost:${PORT}/api/faculty`
        );

        console.log(
          `Faculty Assignments: http://localhost:${PORT}/api/faculty-assignments`
        );

        console.log(
          `Students: http://localhost:${PORT}/api/students`
        );

        console.log(
          `Courses: http://localhost:${PORT}/api/courses`
        );


        console.log(
          `Enrollments: http://localhost:${PORT}/api/enrollments`
        );

        console.log(
          `Freshman: http://localhost:${PORT}/api/freshman`
        );

        console.log(
          `Freshman Eligibility: http://localhost:${PORT}/api/freshman-eligibility`
        );

        console.log(
          `Registrations: http://localhost:${PORT}/api/registrations`
        );

        console.log(
          `Grades: http://localhost:${PORT}/api/grades`
        );

        console.log(
          `Transcripts: http://localhost:${PORT}/api/transcripts`
        );

        console.log(
          `Dashboard: http://localhost:${PORT}/api/dashboard`
        );

        console.log(
          `Reports: http://localhost:${PORT}/api/reports`
        );

        console.log(
          `Audit Logs: http://localhost:${PORT}/api/audit-logs`
        );

        console.log(
          `Academic Terms: http://localhost:${PORT}/api/academic-terms`
        );

        console.log(
          `Academic Structure: http://localhost:${PORT}/api/academic-structure`
        );

        console.log(
          `Student Academic: http://localhost:${PORT}/api/student-academic`
        );

        console.log(
          `Graduation: http://localhost:${PORT}/api/graduation`
        );

        console.log(
          "========================================"
        );
      }
    );
  } catch (error) {
    console.error(
      "Failed to start SIMS server:"
    );

    console.error(error);

    process.exit(1);
  }
}

startServer();
