import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

/* =========================================================
   LAYOUT
========================================================= */

import MainLayout from "../layouts/MainLayout";

/* =========================================================
   PUBLIC PAGES
========================================================= */

import Home from "../pages/Home";
import Login from "../pages/Login";

/* =========================================================
   MAIN PAGES
========================================================= */
import Departments from "../pages/Departments";
import Colleges from "../pages/Colleges";
import Dashboard from "../pages/Dashboard";
import Students from "../pages/Students";
import Courses from "../pages/Courses";
import Registration from "../pages/Registration";
import Grades from "../pages/Grades";
import Transcripts from "../pages/Transcripts";
import AcademicTerms from "../pages/AcademicTerms";
import Graduation from "../pages/Graduation";
import GradeGovernance from "../pages/GradeGovernance";
import Reports from "../pages/Reports";
import Users from "../pages/Users";
import CollegeDepartmentHeadManagement from "../pages/CollegeDepartmentHeadManagement";
import CollegeDepartmentDirectory from "../pages/CollegeDepartmentDirectory";
import AuditLogs from "../pages/AuditLogs";
import AcademicStructure from "../pages/AcademicStructure";
import StudentAcademicPlacement from "../pages/StudentAcademicPlacement";
import Unauthorized from "../pages/Unauthorized";
import NotFound from "../pages/NotFound";
import Profile from "../pages/Profile";
import ChangePassword from "../pages/ChangePassword";
import PenaltyRegistrations from "../pages/PenaltyRegistrations";
import GpaRecords from "../pages/GpaRecords";
import StudentInformationStorage from "../pages/StudentInformationStorage";
/* =========================================================
   FRESHMAN REGISTRATION / ADMISSION
========================================================= */

import FreshmanApplications from "../pages/FreshmanApplications";
import FreshmanEligibilityImport from "../pages/FreshmanEligibilityImport";
import FreshmanRegistration from "../pages/FreshmanRegistration";

/* =========================================================
   LECTURE MANAGEMENT
========================================================= */

import FacultyManagement from "../pages/FacultyManagement";
import FacultyDetails from "../pages/FacultyDetails";
import FacultyDepartmentAssignment from "../pages/FacultyDepartmentAssignment";

/* =========================================================
   COURSE SLIP / GRADE WORKFLOW PAGES
========================================================= */

import DepartmentCourseSlip from "../pages/DepartmentCourseSlip";
import FacultyGradeEntry from "../pages/FacultyGradeEntry";
import DepartmentGradeReview from "../pages/DepartmentGradeReview";

/* =========================================================
   STUDENT COURSE SLIP
========================================================= */

import MyCourseSlips from "../pages/MyCourseSlips";

/* =========================================================
   SIMS ROLES
========================================================= */

const ROLES = {
  ADMIN: "ADMIN",
  REGISTRAR: "REGISTRAR",
  DEPARTMENT_HEAD: "DEPARTMENT_HEAD",
  LECTURE: "LECTURE",
  STUDENT: "STUDENT",
  COLLEAGUE_DEAN: "COLLEAGUE_DEAN",
};

/* =========================================================
   ALL ROLES
========================================================= */

const ALL_ROLES = Object.values(ROLES);

/* =========================================================
   ACADEMIC STAFF
========================================================= */

const ACADEMIC_STAFF_ROLES = [
  ROLES.ADMIN,
  ROLES.REGISTRAR,
  ROLES.DEPARTMENT_HEAD,
];

/* =========================================================
   GRADE ACCESS
========================================================= */

const GRADE_ROLES = [
  ROLES.ADMIN,
  ROLES.REGISTRAR,
  ROLES.DEPARTMENT_HEAD,
  ROLES.LECTURE,
  ROLES.STUDENT,
];

/* =========================================================
   REPORT ACCESS
========================================================= */

const REPORT_ROLES = [
  ROLES.ADMIN,
  ROLES.REGISTRAR,
  ROLES.DEPARTMENT_HEAD,
  ROLES.LECTURE,
];

/* =========================================================
   SESSION HELPERS
========================================================= */

function clearSession() {
  localStorage.removeItem("sims_token");
  localStorage.removeItem("sims_user");
}

/* =========================================================
   CURRENT USER
========================================================= */

function getCurrentUser() {
  try {
    const rawUser =
      localStorage.getItem("sims_user");

    if (!rawUser) {
      return null;
    }

    const user = JSON.parse(rawUser);

    if (
      !user ||
      typeof user !== "object"
    ) {
      return null;
    }

    const normalizedRole = String(user.role || "").trim().toUpperCase();
    if (normalizedRole === "FACULTY") {
      user.role = "LECTURE";
      localStorage.setItem("sims_user", JSON.stringify(user));
    } else if (normalizedRole === "COLLEAGUE") {
      user.role = "COLLEAGUE_DEAN";
      localStorage.setItem("sims_user", JSON.stringify(user));
    }

    return user;
  } catch (error) {
    console.error(
      "Failed to read SIMS user:",
      error
    );

    return null;
  }
}

/* =========================================================
   JWT PAYLOAD
========================================================= */

function getTokenPayload() {
  try {
    const token =
      localStorage.getItem("sims_token");

    if (!token) {
      return null;
    }

    const parts =
      token.split(".");

    if (parts.length !== 3) {
      return null;
    }

    const base64Url =
      parts[1];

    const base64 =
      base64Url
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const paddedBase64 =
      base64 +
      "=".repeat(
        (4 - (base64.length % 4)) % 4
      );

    const json =
      decodeURIComponent(
        window
          .atob(paddedBase64)
          .split("")
          .map(
            (character) =>
              `%${(
                "00" +
                character
                  .charCodeAt(0)
                  .toString(16)
              ).slice(-2)}`
          )
          .join("")
      );

    return JSON.parse(json);
  } catch {
    return null;
  }
}

/* =========================================================
   TOKEN VALIDATION
========================================================= */

function isTokenValid() {
  const token =
    localStorage.getItem("sims_token");

  if (!token) {
    return false;
  }

  const payload =
    getTokenPayload();

  if (!payload) {
    clearSession();
    return false;
  }

  if (
    payload.exp &&
    Date.now() >=
      Number(payload.exp) * 1000
  ) {
    clearSession();
    return false;
  }

  return true;
}

/* =========================================================
   AUTHENTICATION CHECK
========================================================= */

function isAuthenticated() {
  return (
    isTokenValid() &&
    Boolean(getCurrentUser())
  );
}

/* =========================================================
   CURRENT ROLE
========================================================= */

function getCurrentRole() {
  const user =
    getCurrentUser();

  if (!user?.role) {
    return null;
  }

  return String(user.role)
    .trim()
    .toUpperCase();
}

/* =========================================================
   PUBLIC ONLY ROUTE
========================================================= */

function PublicOnlyRoute({
  children,
}) {
  if (isAuthenticated()) {
    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );
  }

  return children;
}

/* =========================================================
   PROTECTED ROUTE
========================================================= */

function ProtectedRoute({
  children,
}) {
  const location =
    useLocation();

  if (!isAuthenticated()) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
        }}
      />
    );
  }

  return children;
}

/* =========================================================
   ROLE ROUTE
========================================================= */

function RoleRoute({
  allowedRoles,
  children,
}) {
  const location =
    useLocation();

  if (!isAuthenticated()) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
        }}
      />
    );
  }

  const user =
    getCurrentUser();

  if (!user) {
    clearSession();

    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
        }}
      />
    );
  }

  const role =
    getCurrentRole();

  if (
    !role ||
    !allowedRoles.includes(role)
  ) {
    return (
      <Navigate
        to="/unauthorized"
        replace
        state={{
          from: location,
          role,
        }}
      />
    );
  }

  return children;
}

/* =========================================================
   APPLICATION ROUTES
========================================================= */

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>

        {/* =================================================
            PUBLIC HOME
        ================================================= */}

        <Route
          path="/"
          element={<Home />}
        />

        <Route path="/features" element={<Home />} />
        <Route path="/academic" element={<Home />} />
        <Route path="/modules" element={<Home />} />
        <Route path="/roles" element={<Home />} />

        {/* =================================================
            LOGIN
        ================================================= */}

        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />

        {/* =================================================
            UNAUTHORIZED
        ================================================= */}

        <Route
          path="/unauthorized"
          element={<Unauthorized />}
        />

        {/* =================================================
            PROTECTED APPLICATION
        ================================================= */}

        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route
            path="/colleges"
            element={
              <RoleRoute allowedRoles={[ROLES.ADMIN, ROLES.REGISTRAR]}>
                <Colleges />
              </RoleRoute>
            }
          />
          <Route
            path="/departments"
            element={
              <RoleRoute allowedRoles={[ROLES.ADMIN, ROLES.REGISTRAR]}>
                <Departments />
              </RoleRoute>
            }
          />
          {/* =================================================
              DASHBOARD
          ================================================= */}

          <Route
            path="/dashboard"
            element={
              <RoleRoute
                allowedRoles={
                  ALL_ROLES
                }
              >
                <Dashboard />
              </RoleRoute>
            }
          />

          {/* =================================================
              FRESHMAN APPLICATIONS
          ================================================= */}
{/* =================================================
    PERSONAL PROFILE
================================================= */}

<Route
  path="/profile"
  element={
    <RoleRoute allowedRoles={ALL_ROLES}>
      <Profile />
    </RoleRoute>
  }
/>

<Route
  path="/change-password"
  element={
    <RoleRoute allowedRoles={ALL_ROLES}>
      <ChangePassword />
    </RoleRoute>
  }
/>

{/* Compatibility routes for existing profile links */}

<Route
  path="/my-profile"
  element={
    <RoleRoute allowedRoles={ALL_ROLES}>
      <Profile />
    </RoleRoute>
  }
/>

<Route
  path="/user-profile"
  element={
    <RoleRoute allowedRoles={ALL_ROLES}>
      <Profile />
    </RoleRoute>
  }
/>
          <Route
            path="/freshman-applications"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <FreshmanApplications />
              </RoleRoute>
            }
          />

          <Route
            path="/freshman-registration"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <FreshmanRegistration />
              </RoleRoute>
            }
          />

          {/* =================================================
              FRESHMAN ELIGIBILITY IMPORT
          ================================================= */}

          <Route
            path="/freshman-eligibility"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <FreshmanEligibilityImport />
              </RoleRoute>
            }
          />

          {/* =================================================
              STUDENTS
          ================================================= */}

          <Route
            path="/students"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                  ROLES.LECTURE,
                  ROLES.COLLEAGUE_DEAN,
                  ROLES.STUDENT,
                ]}
              >
                <Students />
              </RoleRoute>
            }
          />

          {/* =================================================
              ACADEMIC STRUCTURE
          ================================================= */}

          <Route
            path="/academic-structure"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                  ROLES.LECTURE,
                  ROLES.STUDENT,
                ]}
              >
                <AcademicStructure />
              </RoleRoute>
            }
          />

          {/* =================================================
              STUDENT ACADEMIC
          ================================================= */}

          <Route
            path="/student-academic"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                  ROLES.STUDENT,
                ]}
              >
                <StudentAcademicPlacement />
              </RoleRoute>
            }
          />

          {/* =================================================
              COURSES
          ================================================= */}

          <Route
            path="/courses"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                  ROLES.LECTURE,
                  ROLES.STUDENT,
                ]}
              >
                <Courses />
              </RoleRoute>
            }
          />

          {/* =================================================
              LECTURE MANAGEMENT
          ================================================= */}

          <Route
            path="/department-head/faculty"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                ]}
              >
                <FacultyManagement />
              </RoleRoute>
            }
          />

          <Route
            path="/department-head/faculty/:id"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                ]}
              >
                <FacultyDetails />
              </RoleRoute>
            }
          />

          {/* =================================================
              REGISTRATION
          ================================================= */}

          <Route
            path="/registration"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                  ROLES.STUDENT,
                ]}
              >
                <Registration />
              </RoleRoute>
            }
          />

          {/* =================================================
              DEPARTMENT COURSE SLIP
          ================================================= */}

          <Route
            path="/department-course-slip"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                ]}
              >
                <DepartmentCourseSlip />
              </RoleRoute>
            }
          />

          {/* =================================================
              STUDENT COURSE SLIP
          ================================================= */}

          <Route
            path="/course-slips"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.STUDENT,
                ]}
              >
                <MyCourseSlips />
              </RoleRoute>
            }
          />

          <Route
            path="/course-slips/:id"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.STUDENT,
                ]}
              >
                <MyCourseSlips />
              </RoleRoute>
            }
          />

          {/* =================================================
              LEGACY STUDENT COURSE SLIP
          ================================================= */}

          <Route
            path="/my-course-slips"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.STUDENT,
                ]}
              >
                <MyCourseSlips />
              </RoleRoute>
            }
          />

          {/* =================================================
              GRADES
          ================================================= */}

          <Route
            path="/grades"
            element={
              <RoleRoute
                allowedRoles={
                  GRADE_ROLES
                }
              >
                <Grades />
              </RoleRoute>
            }
          />

          {/* =================================================
              LECTURE GRADE ENTRY
          ================================================= */}

          <Route
            path="/faculty/grades"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.LECTURE,
                ]}
              >
                <FacultyGradeEntry />
              </RoleRoute>
            }
          />

          {/* =================================================
              LECTURER DEPARTMENT ASSIGNMENT
          ================================================= */}

          <Route
            path="/faculty-department-assignments"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <FacultyDepartmentAssignment />
              </RoleRoute>
            }
          />

          {/* =================================================
              DEPARTMENT GRADE REVIEW
          ================================================= */}

          <Route
            path="/department/grade-review"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                ]}
              >
                <DepartmentGradeReview />
              </RoleRoute>
            }
          />

          {/* =================================================
              GRADE GOVERNANCE
          ================================================= */}

          <Route
            path="/grade-governance"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.LECTURE,
                ]}
              >
                <GradeGovernance />
              </RoleRoute>
            }
          />

          {/* =================================================
              TRANSCRIPTS
          ================================================= */}

          <Route
            path="/transcripts"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.STUDENT,
                ]}
              >
                <Transcripts />
              </RoleRoute>
            }
          />

          {/* =================================================
              ACADEMIC TERMS
          ================================================= */}

          <Route
            path="/academic-terms"
            element={
              <RoleRoute
                allowedRoles={
                  ACADEMIC_STAFF_ROLES
                }
              >
                <AcademicTerms />
              </RoleRoute>
            }
          />

          {/* =================================================
              PENALTY REGISTERED STUDENTS
          ================================================= */}

          <Route
            path="/penalty-registrations"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <PenaltyRegistrations />
              </RoleRoute>
            }
          />

          {/* =================================================
              GPA RECORD
          ================================================= */}
          <Route
            path="/gpa-records"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <GpaRecords />
              </RoleRoute>
            }
          />

          <Route
            path="/student-information-storage"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <StudentInformationStorage />
              </RoleRoute>
            }
          />

          {/* =================================================
              GRADUATION
          ================================================= */}

          <Route
            path="/graduation"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                  ROLES.DEPARTMENT_HEAD,
                  ROLES.STUDENT,
                ]}
              >
                <Graduation />
              </RoleRoute>
            }
          />

          {/* =================================================
              REPORTS
          ================================================= */}

          <Route
            path="/reports"
            element={
              <RoleRoute
                allowedRoles={
                  REPORT_ROLES
                }
              >
                <Reports />
              </RoleRoute>
            }
          />

          <Route
            path="/college/departments"
            element={
              <RoleRoute allowedRoles={[ROLES.COLLEAGUE_DEAN]}>
                <CollegeDepartmentDirectory />
              </RoleRoute>
            }
          />

          <Route
            path="/college/department-head-management"
            element={
              <RoleRoute allowedRoles={[ROLES.COLLEAGUE_DEAN]}>
                <CollegeDepartmentHeadManagement />
              </RoleRoute>
            }
          />

          {/* =================================================
              USERS
          ================================================= */}

          <Route
            path="/users"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <Users />
              </RoleRoute>
            }
          />

          {/* =================================================
              AUDIT LOGS
          ================================================= */}

          <Route
            path="/audit-logs"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                ]}
              >
                <AuditLogs />
              </RoleRoute>
            }
          />

          {/* =================================================
              NOT FOUND
          ================================================= */}

          <Route
            path="*"
            element={<NotFound />}
          />

        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;
