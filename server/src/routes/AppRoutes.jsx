
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

/*
|--------------------------------------------------------------------------
| Pages
|--------------------------------------------------------------------------
*/
import Departments from "../pages/Departments";
import Login from "../pages/Login";
import Dashboard from "../pages/Dashboard";
import Students from "../pages/Students";
import Courses from "../pages/Courses";
import Registration from "../pages/Registration";
import Grades from "../pages/Grades";
import Transcripts from "../pages/Transcripts";
import Reports from "../pages/Reports";
import Users from "../pages/Users";
import AuditLogs from "../pages/AuditLogs";
import Graduation from "../pages/Graduation";
import Unauthorized from "../pages/Unauthorized";
import NotFound from "../pages/NotFound";
import FreshmanApplications from "../pages/FreshmanApplications";
/*
|--------------------------------------------------------------------------
| Layout / Protection
|--------------------------------------------------------------------------
*/

import ProtectedRoute from "../components/ProtectedRoute";
import MainLayout from "../layouts/MainLayout";

/*
|--------------------------------------------------------------------------
| Role Route
|--------------------------------------------------------------------------
*/

function RoleRoute({
  allowedRoles,
  children,
}) {
  const user = JSON.parse(
    localStorage.getItem(
      "sims_user"
    ) || "null"
  );

  const role = user?.role || "";

  if (!allowedRoles.includes(role)) {
    return (
      <Navigate
        to="/unauthorized"
        replace
      />
    );
  }

  return children;
}

/*
|--------------------------------------------------------------------------
| Application Routes
|--------------------------------------------------------------------------
*/

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>

        {/* ==========================================================
            PUBLIC ROUTES
        ========================================================== */}

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/unauthorized"
          element={<Unauthorized />}
        />

        {/* ==========================================================
            PROTECTED ROUTES
        ========================================================== */}

        <Route
          element={<ProtectedRoute />}
        >
          <Route
            element={<MainLayout />}
          >

            {/* ======================================================
                DASHBOARD
            ====================================================== */}

            <Route
              path="/"
              element={
                <Navigate
                  to="/dashboard"
                  replace
                />
              }
            />

            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            {/* ======================================================
                STUDENTS
            ====================================================== */}

            <Route
              path="/students"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                    "REGISTRAR",
                    "DEPARTMENT_HEAD",
                  ]}
                >
                  <Students />
                </RoleRoute>
              }
            />

            {/* ======================================================
                COURSES
            ====================================================== */}

            <Route
              path="/courses"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                    "REGISTRAR",
                    "DEPARTMENT_HEAD",
                    "LECTURE",
                    "STUDENT",
                  ]}
                >
                  <Courses />
                </RoleRoute>
              }
            />

            {/* ======================================================
                REGISTRATION
            ====================================================== */}

            <Route
              path="/registration"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                    "REGISTRAR",
                    "DEPARTMENT_HEAD",
                    "STUDENT",
                  ]}
                >
                  <Registration />
                </RoleRoute>
              }
            />

            {/* ======================================================
                GRADES
            ====================================================== */}

            <Route
              path="/grades"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                    "REGISTRAR",
                    "DEPARTMENT_HEAD",
                    "LECTURE",
                    "STUDENT",
                  ]}
                >
                  <Grades />
                </RoleRoute>
              }
            />

            {/* ======================================================
                TRANSCRIPTS
            ====================================================== */}

            <Route
              path="/transcripts"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                    "REGISTRAR",
                    "DEPARTMENT_HEAD",
                    "LECTURE",
                    "STUDENT",
                  ]}
                >
                  <Transcripts />
                </RoleRoute>
              }
            />

            {/* ======================================================
                REPORTS
            ====================================================== */}

            <Route
              path="/reports"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                    "REGISTRAR",
                    "DEPARTMENT_HEAD",
                    "LECTURE",
                  ]}
                >
                  <Reports />
                </RoleRoute>
              }
            />
{/* =================================================
    FRESHMAN APPLICATIONS
================================================= */}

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
            {/* ======================================================
                USERS
            ====================================================== */}

            <Route
              path="/users"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                  ]}
                >
                  <Users />
                </RoleRoute>
              }
            />

            {/* ======================================================
                AUDIT LOGS
            ====================================================== */}

            <Route
              path="/audit-logs"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                  ]}
                >
                  <AuditLogs />
                </RoleRoute>
              }
            />
          {/* =================================================
              DEPARTMENTS
          ================================================= */}

          <Route
            path="/departments"
            element={
              <RoleRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.REGISTRAR,
                ]}
              >
                <Departments />
              </RoleRoute>
            }
          />
            {/* ======================================================
                GRADUATION / ACADEMIC PROGRESS
            ====================================================== */}

            <Route
              path="/graduation"
              element={
                <RoleRoute
                  allowedRoles={[
                    "ADMIN",
                    "REGISTRAR",
                    "DEPARTMENT_HEAD",
                    "LECTURE",
                    "STUDENT",
                  ]}
                >
                  <Graduation />
                </RoleRoute>
              }
            />

          </Route>
        </Route>

        {/* ==========================================================
            404
        ========================================================== */}

        <Route
          path="*"
          element={<NotFound />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;
