import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
  getDashboard,
  getMyProfile,
} from "../services/api";

import {
  getMyAcademicPlacement,
} from "../services/studentAcademicApi";

import "./Dashboard.css";

function getCurrentUser() {
  try {
    return JSON.parse(
      localStorage.getItem("sims_user") || "null"
    );
  } catch {
    return null;
  }
}

function Dashboard() {
  const navigate = useNavigate();

  const currentUser = getCurrentUser();

  const role = String(
    currentUser?.role || "USER"
  )
    .trim()
    .toUpperCase();

  const userName =
    currentUser?.fullName ||
    currentUser?.firstName ||
    currentUser?.name ||
    currentUser?.username ||
    "User";

  const userEmail =
    currentUser?.email || "";

  const isStudent =
    role === "STUDENT";

  const canManageAcademic =
    [
      "ADMIN",
      "REGISTRAR",
      "DEPARTMENT_HEAD",
    ].includes(role);

  const [data, setData] =
    useState(null);

  const [academicPlacement, setAcademicPlacement] =
    useState(null);

  const [error, setError] =
    useState("");

  const [academicError, setAcademicError] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [academicLoading, setAcademicLoading] =
    useState(isStudent);

  const [admissionProfile, setAdmissionProfile] =
    useState(null);

  const [admissionLoading, setAdmissionLoading] =
    useState(isStudent);

  const [admissionRefreshing, setAdmissionRefreshing] =
    useState(false);

  const [admissionError, setAdmissionError] =
    useState("");

  /*
  |--------------------------------------------------------------------------
  | Load dashboard
  |--------------------------------------------------------------------------
  */


  useEffect(() => {
    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        const response =
          await getDashboard();

        setData(response);
      } catch (err) {
        console.error(
          "Dashboard error:",
          err
        );

        setError(
          err.message ||
            "Failed to load dashboard."
        );

        /*
         * Keep rendering the page so a freshman can still
         * see their admission status from /users/me even when
         * the general dashboard endpoint has a separate issue.
         */
        setData({});
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  /*
  |--------------------------------------------------------------------------
  | Load student academic placement
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    if (!isStudent) {
      setAcademicLoading(false);
      return;
    }

    loadAcademicPlacement();
  }, [isStudent]);

  async function loadAcademicPlacement() {
    try {
      setAcademicLoading(true);
      setAcademicError("");

      const response =
        await getMyAcademicPlacement();

      setAcademicPlacement(
        response
      );
    } catch (err) {
      console.error(
        "Academic placement error:",
        err
      );

      setAcademicError(
        err.message ||
          "Failed to load academic placement."
      );
    } finally {
      setAcademicLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Load freshman admission status
  |--------------------------------------------------------------------------
  |
  | The status is loaded independently from normal dashboard statistics.
  | It is refreshed immediately, every 10 seconds, when the browser tab
  | becomes visible, and when the student presses "Refresh Status".
  |--------------------------------------------------------------------------
  */

  const loadAdmissionStatus = useCallback(
    async (showLoading = false) => {
      if (!isStudent) {
        setAdmissionLoading(false);
        return;
      }

      try {
        if (showLoading) {
          setAdmissionLoading(true);
        } else {
          setAdmissionRefreshing(true);
        }

        setAdmissionError("");

        const response = await getMyProfile();
        const profile = response?.user || null;

        if (!profile) {
          throw new Error(
            "Unable to retrieve your student profile."
          );
        }

        setAdmissionProfile(profile);

        try {
          const storedUser = JSON.parse(
            localStorage.getItem("sims_user") || "null"
          );

          localStorage.setItem(
            "sims_user",
            JSON.stringify({
              ...(storedUser || {}),
              ...profile,
            })
          );

          window.dispatchEvent(
            new Event("sims-auth-changed")
          );
        } catch (storageError) {
          console.warn(
            "Unable to synchronize SIMS user session:",
            storageError
          );
        }
      } catch (err) {
        console.error(
          "Freshman admission status error:",
          err
        );

        setAdmissionError(
          err.message ||
            "Unable to load admission status."
        );
      } finally {
        setAdmissionLoading(false);
        setAdmissionRefreshing(false);
      }
    },
    [isStudent]
  );

  useEffect(() => {
    if (!isStudent) {
      setAdmissionLoading(false);
      return undefined;
    }

    loadAdmissionStatus(true);

    const intervalId = window.setInterval(() => {
      loadAdmissionStatus(false);
    }, 10000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadAdmissionStatus(false);
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.clearInterval(intervalId);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [isStudent, loadAdmissionStatus]);

  /*
  |--------------------------------------------------------------------------
  | Logout
  |--------------------------------------------------------------------------
  */

  function handleLogout() {
    localStorage.removeItem(
      "sims_token"
    );

    localStorage.removeItem(
      "sims_user"
    );

    navigate("/login", {
      replace: true,
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Loading state
  |--------------------------------------------------------------------------
  */

  if (loading) {
    return (
      <div className="app-layout">
        <Sidebar
          role={role}
          userName={userName}
          userEmail={userEmail}
          onLogout={handleLogout}
        />

        <main className="main-content">
          <div className="loading-card">
            <div className="loading-spinner"></div>

            <h3>
              Loading Dashboard
            </h3>

            <p>
              Please wait while we load
              your dashboard...
            </p>
          </div>
        </main>
      </div>
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Dashboard error
  |--------------------------------------------------------------------------
  |
  | Do not stop rendering the dashboard when the general statistics endpoint
  | fails. Student admission status is loaded independently from /users/me.
  |--------------------------------------------------------------------------
  */

  const summary =
    data?.summary || {};

  /*
  |--------------------------------------------------------------------------
  | Latest admission application snapshot
  |--------------------------------------------------------------------------
  */
  const admissionApplication =
    admissionProfile?.freshmanApplication ||
    currentUser?.freshmanApplication ||
    (
      admissionProfile?.admissionStatus
        ? {
            status:
              admissionProfile.admissionStatus,
          }
        : currentUser?.admissionStatus
        ? {
            status:
              currentUser.admissionStatus,
          }
        : null
    );

  /*
  |--------------------------------------------------------------------------
  | Render
  |--------------------------------------------------------------------------
  */

  return (
    <div className="app-layout">

      {/* =====================================================
          SIDEBAR
      ====================================================== */}

      <Sidebar
        role={role}
        userName={userName}
        userEmail={userEmail}
        onLogout={handleLogout}
      />

      {/* =====================================================
          MAIN CONTENT
      ====================================================== */}

      <main className="main-content">

        {/* ===================================================
            HEADER
        ==================================================== */}

        <div className="dashboard-header">

          <div>
            <span className="dashboard-label">
              SIMS MANAGEMENT SYSTEM
            </span>

            <h2>
              Dashboard
            </h2>

            <p>
              Welcome to your SIMS dashboard.
              Here is your current system overview.
            </p>
          </div>

          <span className="role-badge">
            {role}
          </span>

        </div>

        {error && (
          <div className="error-card dashboard-inline-error">
            <div className="error-icon">
              !
            </div>

            <div>
              <h3>
                Some dashboard information is unavailable
              </h3>

              <p>
                {error}
              </p>
            </div>
          </div>
        )}

        {/* ===================================================
            SYSTEM OVERVIEW
        ==================================================== */}

        <section className="dashboard-section">

          <div className="section-heading">
            <div>
              <h3>
                System Overview
              </h3>

              <p>
                Current academic and system statistics
              </p>
            </div>
          </div>

          <div className="stats-grid">

            <StatCard
              title="Active Students"
              value={
                summary.activeStudents
              }
              icon="ðŸ‘¨â€ðŸŽ“"
              color="blue"
            />

            <StatCard
              title="Active Courses"
              value={
                summary.activeCourses
              }
              icon="ðŸ“š"
              color="purple"
            />

            <StatCard
              title="Current Enrollments"
              value={
                summary.currentEnrollments
              }
              icon="ðŸ“"
              color="green"
            />

            <StatCard
              title="Grades Entered"
              value={
                summary.totalGrades
              }
              icon="ðŸŽ“"
              color="orange"
            />

            <StatCard
              title="Active Users"
              value={
                summary.activeUsers
              }
              icon="ðŸ‘¥"
              color="red"
            />

          </div>

        </section>

        {/* ===================================================
            FRESHMAN ADMISSION STATUS
        ==================================================== */}

        {isStudent && (
          <section className="dashboard-section admission-dashboard-section">

            <div className="section-heading admission-dashboard-heading">

              <div>
                <span className="admission-section-eyebrow">
                  UNIVERSITY ADMISSION
                </span>

                <h3>
                  Freshman Admission Status
                </h3>

                <p>
                  This is the current status of your freshman
                  admission application.
                </p>
              </div>

              <div className="admission-heading-actions">

                {admissionApplication?.applicationNumber && (
                  <span className="admission-application-number">
                    {admissionApplication.applicationNumber}
                  </span>
                )}

                <button
                  type="button"
                  className="section-action-button"
                  onClick={() =>
                    loadAdmissionStatus(false)
                  }
                  disabled={
                    admissionLoading ||
                    admissionRefreshing
                  }
                >
                  {admissionRefreshing
                    ? "Refreshing..."
                    : "Refresh Status"}
                </button>

              </div>

            </div>

            {admissionLoading ? (

              <div className="admission-status-card admission-status-loading">

                <div className="admission-status-spinner" />

                <div>
                  <span className="admission-status-label">
                    ADMISSION STATUS
                  </span>

                  <strong>
                    Checking your application...
                  </strong>

                  <p>
                    Loading the latest admission information
                    from the university database.
                  </p>
                </div>

              </div>

            ) : admissionApplication ? (

              <FreshmanAdmissionStatusCard
                application={
                  admissionApplication
                }
              />

            ) : admissionError ? (

              <div className="admission-status-card admission-status-error">

                <div className="admission-status-symbol">
                  !
                </div>

                <div>
                  <span className="admission-status-label">
                    ADMISSION STATUS
                  </span>

                  <strong>
                    Unable to load your application status
                  </strong>

                  <p>
                    {admissionError}
                  </p>

                  <button
                    type="button"
                    className="admission-inline-retry"
                    onClick={() =>
                      loadAdmissionStatus(false)
                    }
                  >
                    Try Again
                  </button>
                </div>

              </div>

            ) : (

              <FreshmanAdmissionStatusCard
                application={null}
              />

            )}

          </section>
        )}

        {/* ===================================================
            STUDENT ACADEMIC PLACEMENT
        ==================================================== */}

        {isStudent && (
          <section className="dashboard-section">

            <div className="section-heading">

              <div>
                <h3>
                  My Academic Placement
                </h3>

                <p>
                  Your current university academic
                  structure
                </p>
              </div>

              <button
                type="button"
                className="section-action-button"
                onClick={() =>
                  navigate(
                    "/student-academic"
                  )
                }
              >
                View Details â†’
              </button>

            </div>

            {academicLoading ? (
              <div className="academic-loading-card">
                <div className="loading-spinner small"></div>

                <span>
                  Loading academic placement...
                </span>
              </div>
            ) : academicError ? (
              <div className="academic-error-card">

                <div>
                  <strong>
                    Academic placement unavailable
                  </strong>

                  <p>
                    {academicError}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={
                    loadAcademicPlacement
                  }
                >
                  Retry
                </button>

              </div>
            ) : (
              <StudentAcademicCard
                placement={
                  academicPlacement
                }
                onOpen={() =>
                  navigate(
                    "/student-academic"
                  )
                }
              />
            )}

          </section>
        )}

        {/* ===================================================
            LECTURE
        ==================================================== */}

        {role === "LECTURE" &&
          data.faculty && (
            <section className="dashboard-section">

              <div className="section-heading">

                <div>
                  <h3>
                    Faculty Overview
                  </h3>

                  <p>
                    Summary of your teaching
                    activities
                  </p>
                </div>

              </div>

              <div className="stats-grid">

                <StatCard
                  title="My Courses"
                  value={
                    data.faculty
                      .assignedCourseCount
                  }
                  icon="ðŸ“˜"
                  color="blue"
                />

                <StatCard
                  title="Students"
                  value={
                    data.faculty
                      .enrolledStudentCount
                  }
                  icon="ðŸ‘¨â€ðŸŽ“"
                  color="green"
                />

                <StatCard
                  title="Grades Entered"
                  value={
                    data.faculty
                      .gradesEntered
                  }
                  icon="ðŸ“Š"
                  color="orange"
                />

              </div>

              <div className="table-section">

                <div className="table-header">
                  <h3>
                    My Assigned Courses
                  </h3>

                  <p>
                    Courses currently assigned
                    to you
                  </p>
                </div>

                <SimpleTable
                  columns={[
                    "Code",
                    "Course",
                    "Credits",
                  ]}
                  rows={(
                    data.faculty
                      .assignedCourses ||
                    []
                  ).map(
                    (course) => [
                      course.courseCode,
                      course.courseName,
                      course.credits ??
                        course.creditHours ??
                        0,
                    ]
                  )}
                />

              </div>

            </section>
          )}

        {/* ===================================================
            STUDENT ACADEMIC PERFORMANCE
        ==================================================== */}

        {role === "STUDENT" &&
          data.student?.linked && (

            <section className="dashboard-section">

              <div className="section-heading">

                <div>
                  <h3>
                    My Academic Overview
                  </h3>

                  <p>
                    Your current academic
                    performance
                  </p>
                </div>

                <button
                  type="button"
                  className="section-action-button"
                  onClick={() =>
                    navigate(
                      "/grades"
                    )
                  }
                >
                  View Grades â†’
                </button>

              </div>

              <div className="stats-grid">

                <StatCard
                  title="Current Courses"
                  value={
                    data.student
                      .currentCourseCount
                  }
                  icon="ðŸ“š"
                  color="blue"
                />

                <StatCard
                  title="Total Courses"
                  value={
                    data.student
                      .totalCourseCount
                  }
                  icon="ðŸ“–"
                  color="purple"
                />

                <StatCard
                  title="Graded Courses"
                  value={
                    data.student
                      .gradedCourseCount
                  }
                  icon="âœ…"
                  color="green"
                />

                <StatCard
                  title="Cumulative GPA"
                  value={Number(
                    data.student
                      .cumulativeGPA ||
                      0
                  ).toFixed(2)}
                  icon="â­"
                  color="orange"
                />

              </div>

              <div className="table-section">

                <div className="table-header">

                  <h3>
                    Recent Courses
                  </h3>

                  <p>
                    Your latest academic
                    records
                  </p>

                </div>

                <SimpleTable
                  columns={[
                    "Course",
                    "Semester",
                    "Year",
                    "Grade",
                  ]}
                  rows={(
                    data.student
                      .recentCourses ||
                    []
                  ).map(
                    (item) => [
                      item.course
                        ?.courseCode ||
                        "-",

                      item.semester,

                      item.year,

                      item.grade
                        ?.letterGrade ||
                        "Pending",
                    ]
                  )}
                />

              </div>

            </section>
          )}

        {/* ===================================================
            STAFF REGISTRATION ACTIVITY
        ==================================================== */}

        {(
          role === "ADMIN" ||
          role === "REGISTRAR" ||
          role === "DEPARTMENT_HEAD"
        ) &&
          data.academic && (

            <section className="dashboard-section">

              <div className="section-heading">

                <div>
                  <h3>
                    Recent Registration Activity
                  </h3>

                  <p>
                    Latest student enrollment
                    activity
                  </p>
                </div>

                <button
                  type="button"
                  className="section-action-button"
                  onClick={() =>
                    navigate(
                      "/registration"
                    )
                  }
                >
                  Registration â†’
                </button>

              </div>

              <div className="table-section">

                <SimpleTable
                  columns={[
                    "Student",
                    "Course",
                    "Semester",
                    "Year",
                    "Status",
                  ]}
                  rows={(
                    data.academic
                      .recentEnrollments ||
                    []
                  ).map(
                    (item) => [
                      `${item.student?.firstName || ""} ${
                        item.student?.lastName || ""
                      }`.trim(),

                      item.course
                        ?.courseCode ||
                        "-",

                      item.semester,

                      item.year,

                      item.status,
                    ]
                  )}
                />

              </div>

            </section>
          )}

        {/* ===================================================
            ACADEMIC MANAGEMENT
        ==================================================== */}

        {canManageAcademic && (
          <section className="dashboard-section">

            <div className="section-heading">

              <div>
                <h3>
                  Academic Management
                </h3>

                <p>
                  Manage university academic
                  structure and student placement
                </p>
              </div>

              <div className="academic-management-badge">
                {role === "ADMIN"
                  ? "ADMIN"
                  : role === "REGISTRAR"
                  ? "REGISTRAR"
                  : "DEPARTMENT HEAD"}
              </div>

            </div>

            <div className="academic-management-card">

              <div className="academic-management-icon">
                ðŸŽ“
              </div>

              <div className="academic-management-content">

                <h3>
                  College â†’ Department â†’
                  Program â†’ Curriculum
                </h3>

                <p>
                  Maintain the academic hierarchy
                  and assign students to the correct
                  academic program and curriculum.
                </p>

                <div className="academic-flow">

                  <FlowStep
                    number="01"
                    label="College"
                  />

                  <FlowArrow />

                  <FlowStep
                    number="02"
                    label="Department"
                  />

                  <FlowArrow />

                  <FlowStep
                    number="03"
                    label="Program"
                  />

                  <FlowArrow />

                  <FlowStep
                    number="04"
                    label="Curriculum"
                  />

                </div>

              </div>

              <div className="academic-management-actions">

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      "/academic-structure"
                    )
                  }
                >
                  Academic Structure
                  <span>â†’</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      "/student-academic"
                    )
                  }
                >
                  Student Placement
                  <span>â†’</span>
                </button>

              </div>

            </div>

          </section>
        )}

        {/* ===================================================
            COLLEAGUE
        ==================================================== */}

        {role === "COLLEAGUE" &&
          data.system && (

            <section className="dashboard-section">

              <div className="section-heading">

                <div>
                  <h3>
                    System Monitoring
                  </h3>

                  <p>
                    Monitor system users
                    and activity
                  </p>
                </div>

              </div>

              <div className="system-card">

                <div className="active-users">

                  <div className="active-users-icon">
                    ðŸ‘¥
                  </div>

                  <div>
                    <span>
                      Active Users
                    </span>

                    <strong>
                      {
                        data.system
                          .activeUsers
                      }
                    </strong>
                  </div>

                </div>

                <div className="table-header">
                  <h3>
                    Recent User Accounts
                  </h3>

                  <p>
                    Recently created or
                    updated users
                  </p>
                </div>

                <SimpleTable
                  columns={[
                    "Name",
                    "Email",
                    "Role",
                    "Status",
                  ]}
                  rows={(
                    data.system
                      .recentUsers ||
                    []
                  ).map(
                    (user) => [
                      `${user.firstName || ""} ${
                        user.lastName || ""
                      }`.trim(),

                      user.email,

                      user.role,

                      user.isActive
                        ? "Active"
                        : "Inactive",
                    ]
                  )}
                />

              </div>

            </section>
          )}

        {/* ===================================================
            QUICK ACCESS
        ==================================================== */}

        <section className="dashboard-section">

          <div className="section-heading">

            <div>
              <h3>
                Quick Access
              </h3>

              <p>
                Frequently used SIMS services
              </p>
            </div>

          </div>

          <div className="quick-access-grid">

            <QuickAction
              icon="ðŸ“š"
              title="Courses"
              description="Manage and view courses"
              path="/courses"
              navigate={navigate}
            />

            <QuickAction
              icon="ðŸ“"
              title="Registration"
              description="Course registration"
              path="/registration"
              navigate={navigate}
            />

            <QuickAction
              icon="ðŸŽ“"
              title="Grades"
              description="Academic grades"
              path="/grades"
              navigate={navigate}
            />

            <QuickAction
              icon="ðŸ“„"
              title="Transcripts"
              description="Student transcripts"
              path="/transcripts"
              navigate={navigate}
            />

            <QuickAction
              icon="ðŸ†"
              title="Graduation"
              description="Graduation progress"
              path="/graduation"
              navigate={navigate}
            />

            <QuickAction
              icon="ðŸ›"
              title="Academic Structure"
              description="College and curriculum"
              path="/academic-structure"
              navigate={navigate}
            />

          </div>

        </section>

        {/* ===================================================
            FOOTER
        ==================================================== */}

        <footer className="dashboard-footer">
          <span>
            Student Information Management System
          </span>

          <span>
            Mekdela Amba University
          </span>

          <span>
            Â© {new Date().getFullYear()}
          </span>
        </footer>

      </main>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Freshman Admission Status Card
|--------------------------------------------------------------------------
*/

function FreshmanAdmissionStatusCard({
  application,
}) {
  const rawStatus = String(
    application?.status || ""
  )
    .trim()
    .toUpperCase();

  const status = [
    "PENDING",
    "APPROVED",
    "REJECTED",
  ].includes(rawStatus)
    ? rawStatus
    : application
    ? "UNKNOWN"
    : "NO_APPLICATION";

  const config = {
    PENDING: {
      title: "Application Under Review",
      message:
        "Your freshman application has been submitted successfully and is waiting for review by the university.",
      symbol: "⏳",
    },

    APPROVED: {
      title: "Admission Approved",
      message:
        "Congratulations! Your freshman admission application has been approved and your student account is active.",
      symbol: "✓",
    },

    REJECTED: {
      title: "Application Rejected",
      message:
        "Your freshman admission application was not approved.",
      symbol: "!",
    },

    UNKNOWN: {
      title: "Admission Status Unavailable",
      message:
        "Your application exists, but its current status is not recognized by SIMS.",
      symbol: "?",
    },

    NO_APPLICATION: {
      title: "No Freshman Application Found",
      message:
        "No freshman admission application is currently linked to this student account.",
      symbol: "—",
    },
  };

  const current = config[status];

  return (
    <div
      className={`admission-status-card admission-status-${status.toLowerCase()}`}
    >
      <div className="admission-status-symbol">
        {current.symbol}
      </div>

      <div className="admission-status-content">
        <div className="admission-status-top">
          <div>
            <span className="admission-status-label">
              CURRENT ADMISSION DECISION
            </span>

            <h3>
              {current.title}
            </h3>
          </div>

          <span className="admission-status-badge">
            {status.replace("_", " ")}
          </span>
        </div>

        <p>
          {current.message}
        </p>

        {status === "REJECTED" &&
          application?.rejectionReason && (
            <div className="admission-rejection-reason">
              <strong>
                Reason for rejection
              </strong>

              <p>
                {application.rejectionReason}
              </p>
            </div>
          )}

        {application && (
          <div className="admission-status-meta">
            <div>
              <span>
                Application Number
              </span>

              <strong>
                {application.applicationNumber ||
                  "Not assigned"}
              </strong>
            </div>

            <div>
              <span>
                Submitted
              </span>

              <strong>
                {formatDashboardDate(
                  application.submittedAt
                )}
              </strong>
            </div>

            <div>
              <span>
                Reviewed
              </span>

              <strong>
                {formatDashboardDate(
                  application.reviewedAt
                )}
              </strong>
            </div>
          </div>
        )}

        {status === "PENDING" && (
          <div className="admission-status-notice">
            <strong>
              What happens next?
            </strong>

            <span>
              The Registrar or authorized university
              officer will review your submitted
              information and documents. You do not
              need to submit the application again.
              This status will update automatically
              after a decision.
            </span>
          </div>
        )}

        {status === "APPROVED" && (
          <div className="admission-status-notice admission-status-notice-approved">
            <strong>
              Admission confirmed
            </strong>

            <span>
              Your admission is approved. Your student
              account is active and you can continue
              using the academic services available
              to you.
            </span>
          </div>
        )}

        {status === "REJECTED" && (
          <div className="admission-status-notice admission-status-notice-rejected">
            <strong>
              Contact the Registrar
            </strong>

            <span>
              Review the rejection reason above and
              contact the appropriate university office
              if you need clarification or further
              instructions.
            </span>
          </div>
        )}

      </div>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Format Admission Date
|--------------------------------------------------------------------------
*/

function formatDashboardDate(value) {
  if (!value) {
    return "Not yet reviewed";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString();
}

/*
|--------------------------------------------------------------------------
| Student Academic Card
|--------------------------------------------------------------------------
*/

function StudentAcademicCard({
  placement,
  onOpen,
}) {
  const student =
    placement?.student || {};

  const academic =
    placement?.academic || {};

  const college =
    academic.college || {};

  const department =
    academic.department || {};

  const program =
    academic.program || {};

  const curriculum =
    academic.curriculum || {};

  const placed =
    Boolean(
      academic.programId &&
        academic.curriculumId
    );

  return (
    <div className="student-academic-card">

      <div className="student-academic-card-header">

        <div className="student-academic-avatar">
          ðŸŽ“
        </div>

        <div className="student-academic-heading">

          <span>
            {student.studentId ||
              "Student"}
          </span>

          <h3>
            {student.fullName ||
              "Student"}
          </h3>

          <p>
            Current academic placement
          </p>

        </div>

        <span
          className={
            placed
              ? "academic-placement-status placed"
              : "academic-placement-status not-placed"
          }
        >
          {placed
            ? "PLACED"
            : "NOT PLACED"}
        </span>

      </div>

      <div className="student-academic-hierarchy">

        <AcademicPlacementItem
          label="College"
          code={college.code}
          value={
            college.name ||
            "Not assigned"
          }
        />

        <AcademicPlacementItem
          label="Department"
          code={department.code}
          value={
            department.name ||
            "Not assigned"
          }
        />

        <AcademicPlacementItem
          label="Program"
          code={program.code}
          value={
            program.name ||
            "Not assigned"
          }
        />

        <AcademicPlacementItem
          label="Curriculum"
          code={
            curriculum.version
              ? `Version ${curriculum.version}`
              : undefined
          }
          value={
            curriculum.name ||
            "Not assigned"
          }
        />

      </div>

      {curriculum.id && (
        <div className="academic-credit-row">

          <div>
            <span>
              Curriculum Credits
            </span>

            <strong>
              {
                curriculum.totalCredits ??
                0
              }
            </strong>
          </div>

          <div>
            <span>
              Minimum Graduation
            </span>

            <strong>
              {
                curriculum.minimumGraduationCredits ??
                0
              }
            </strong>
          </div>

          <div>
            <span>
              Curriculum Status
            </span>

            <strong>
              {
                curriculum.status ||
                "â€”"
              }
            </strong>
          </div>

        </div>
      )}

      <div className="academic-card-footer">

        <span>
          View your complete College,
          Department, Program and Curriculum.
        </span>

        <button
          type="button"
          onClick={onOpen}
        >
          View Academic Profile â†’
        </button>

      </div>

    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Academic Placement Item
|--------------------------------------------------------------------------
*/

function AcademicPlacementItem({
  label,
  code,
  value,
}) {
  return (
    <div className="academic-placement-item">

      <span>
        {label}
      </span>

      <strong>
        {value}
      </strong>

      {code && (
        <small>
          {code}
        </small>
      )}

    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Flow Step
|--------------------------------------------------------------------------
*/

function FlowStep({
  number,
  label,
}) {
  return (
    <div className="flow-step">

      <span>
        {number}
      </span>

      <strong>
        {label}
      </strong>

    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Flow Arrow
|--------------------------------------------------------------------------
*/

function FlowArrow() {
  return (
    <span className="flow-arrow">
      â†’
    </span>
  );
}

/*
|--------------------------------------------------------------------------
| Quick Action
|--------------------------------------------------------------------------
*/

function QuickAction({
  icon,
  title,
  description,
  path,
  navigate,
}) {
  return (
    <button
      type="button"
      className="quick-access-card"
      onClick={() =>
        navigate(path)
      }
    >
      <span className="quick-access-icon">
        {icon}
      </span>

      <span className="quick-access-content">
        <strong>
          {title}
        </strong>

        <small>
          {description}
        </small>
      </span>

      <span className="quick-access-arrow">
        â†’
      </span>
    </button>
  );
}

/*
|--------------------------------------------------------------------------
| SIDEBAR
|--------------------------------------------------------------------------
*/

function Sidebar({
  role,
  userName,
  userEmail,
  onLogout,
}) {
  const links = [
    {
      label: "Dashboard",
      icon: "â–¦",
      path: "/dashboard",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "LECTURE",
        "STUDENT",
        "COLLEAGUE",
      ],
    },

    {
      label: "Students",
      icon: "ðŸ‘¨â€ðŸŽ“",
      path: "/students",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "LECTURE",
        "STUDENT",
        "COLLEAGUE",
      ],
    },

    {
      label: "Academic Structure",
      icon: "ðŸ›",
      path: "/academic-structure",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "LECTURE",
        "STUDENT",
      ],
    },

    {
      label: "Student Academic",
      icon: "ðŸŽ“",
      path: "/student-academic",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "STUDENT",
      ],
    },

    {
      label: "Courses",
      icon: "ðŸ“š",
      path: "/courses",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "LECTURE",
        "STUDENT",
      ],
    },

    {
      label: "Course Sections",
      icon: "â–¤",
      path: "/course-sections",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "LECTURE",
        "STUDENT",
      ],
    },

    {
      label: "Registration",
      icon: "ðŸ“",
      path: "/registration",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "STUDENT",
      ],
    },

    {
      label: "Grades",
      icon: "ðŸŽ“",
      path: "/grades",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "LECTURE",
        "STUDENT",
      ],
    },

    {
      label: "Users",
      icon: "ðŸ‘¥",
      path: "/users",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "COLLEAGUE",
      ],
    },

    {
      label: "Profile",
      icon: "ðŸ‘¤",
      path: "/profile",
      roles: [
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "LECTURE",
        "STUDENT",
        "COLLEAGUE",
      ],
    },
  ];

  const visibleLinks =
    links.filter((link) =>
      link.roles.includes(role)
    );

  return (
    <aside className="sidebar">

      {/* LOGO */}

      <div className="sidebar-brand">

        <div className="sidebar-logo">
          ðŸŽ“
        </div>

        <div>
          <h1>
            SIMS
          </h1>

          <span>
            Management System
          </span>
        </div>

      </div>

      {/* NAVIGATION */}

      <nav className="sidebar-nav">

        <div className="nav-title">
          MAIN MENU
        </div>

        {visibleLinks.map(
          (link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={({ isActive }) =>
                `sidebar-link ${
                  isActive
                    ? "active"
                    : ""
                }`
              }
            >
              <span className="sidebar-link-icon">
                {link.icon}
              </span>

              <span>
                {link.label}
              </span>
            </NavLink>
          )
        )}

      </nav>

      {/* USER */}

      <div className="sidebar-bottom">

        <div className="sidebar-user">

          <div className="user-avatar">
            {userName
              ?.charAt(0)
              ?.toUpperCase() ||
              "U"}
          </div>

          <div className="user-info">

            <strong>
              {userName}
            </strong>

            <span>
              {role}
            </span>

            {userEmail && (
              <small>
                {userEmail}
              </small>
            )}

          </div>

        </div>

        <button
          type="button"
          onClick={
            onLogout
          }
          className="logout-button"
        >
          <span>
            â†ª
          </span>

          Sign Out
        </button>

      </div>

    </aside>
  );
}

/*
|--------------------------------------------------------------------------
| STAT CARD
|--------------------------------------------------------------------------
*/

function StatCard({
  title,
  value,
  icon,
  color,
}) {
  return (
    <div
      className={`stat-card ${color}`}
    >
      <div className="stat-card-top">

        <div className="stat-icon">
          {icon}
        </div>

        <span className="stat-title">
          {title}
        </span>

      </div>

      <div className="stat-value">
        {value ?? 0}
      </div>

      <div className="stat-card-line"></div>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| TABLE
|--------------------------------------------------------------------------
*/

function SimpleTable({
  columns,
  rows,
}) {
  if (
    !rows ||
    rows.length === 0
  ) {
    return (
      <div className="empty-table">

        <div className="empty-icon">
          ðŸ“­
        </div>

        <h4>
          No records available
        </h4>

        <p>
          There are currently no
          records to display.
        </p>

      </div>
    );
  }

  return (
    <div className="table-wrapper">

      <table className="dashboard-table">

        <thead>
          <tr>
            {columns.map(
              (column) => (
                <th
                  key={column}
                >
                  {column}
                </th>
              )
            )}
          </tr>
        </thead>

        <tbody>

          {rows.map(
            (row, index) => (
              <tr
                key={index}
              >
                {row.map(
                  (
                    value,
                    valueIndex
                  ) => {

                    const isStatus =
                      value ===
                        "Active" ||
                      value ===
                        "Inactive" ||
                      value ===
                        "Pending" ||
                      value ===
                        "APPROVED" ||
                      value ===
                        "ENROLLED";

                    return (
                      <td
                        key={
                          valueIndex
                        }
                      >
                        {isStatus ? (
                          <span
                            className={`status-badge ${
                              String(
                                value
                              ).toLowerCase()
                            }`}
                          >
                            {value}
                          </span>
                        ) : (
                          value ??
                          "-"
                        )}
                      </td>
                    );
                  }
                )}
              </tr>
            )
          )}

        </tbody>

      </table>

    </div>
  );
}

export default Dashboard;
