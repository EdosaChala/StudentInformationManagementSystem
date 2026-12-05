import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
  getDashboard,
  getMyProfile,
} from "../services/api";
import DashboardWorkPanel from "../components/DashboardWorkPanel";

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

  const isStudent = role === "STUDENT";

  const canManageAcademic = [
    "ADMIN",
    "REGISTRAR",
  ].includes(role);

  const [data, setData] = useState(null);
  const [academicPlacement, setAcademicPlacement] = useState(null);
  const [error, setError] = useState("");
  const [academicError, setAcademicError] = useState("");
  const [loading, setLoading] = useState(true);
  const [trafficPeriod, setTrafficPeriod] = useState("month");
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [academicLoading, setAcademicLoading] = useState(isStudent);
  const [admissionProfile, setAdmissionProfile] = useState(null);
  const [admissionLoading, setAdmissionLoading] = useState(isStudent);
  const [admissionRefreshing, setAdmissionRefreshing] = useState(false);
  const [admissionError, setAdmissionError] = useState("");

  // Load live dashboard statistics and the selected admin traffic range.
  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        setLoading(true);
        setRefreshing(true);
        setError("");

        const response = await getDashboard({
          period: trafficPeriod,
        });

        if (!cancelled) {
          setData(response);
          setLastUpdated(new Date());
        }
      } catch (err) {
        console.error("Dashboard error:", err);

        if (!cancelled) {
          setError(
            err.message || "Failed to load dashboard."
          );

          // Keep existing metrics visible if a range refresh fails.
          setData((current) => current || {});
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [trafficPeriod, refreshKey]);

  // Load student academic placement.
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

      const response = await getMyAcademicPlacement();
      setAcademicPlacement(response);
    } catch (err) {
      console.error("Academic placement error:", err);

      setAcademicError(
        err.message || "Failed to load academic placement."
      );
    } finally {
      setAcademicLoading(false);
    }
  }

  // Load and refresh freshman admission status.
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
          err.message || "Unable to load admission status."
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

  // Initial loading state. MainLayout provides the shared sidebar for every role.
  if (loading && !data) {
    if (role === "ADMIN") {
      return (
        <div className="admin-dashboard-loading">
          <div className="admin-loading-pulse" />
          <strong>Loading your live dashboard</strong>
          <span>Getting the latest SIMS activity...</span>
        </div>
      );
    }

    return (
      <div className="dashboard-page">
        <div className="loading-card">
          <div className="loading-spinner"></div>

          <h3>Loading Dashboard</h3>

          <p>
            Please wait while we load your dashboard...
          </p>
        </div>
      </div>
    );
  }

  const summary = data?.summary || {};

  // Latest admission application information.
  const admissionApplication =
    admissionProfile?.freshmanApplication ||
    currentUser?.freshmanApplication ||
    (admissionProfile?.admissionStatus
      ? {
          status: admissionProfile.admissionStatus,
        }
      : currentUser?.admissionStatus
      ? {
          status: currentUser.admissionStatus,
        }
      : null);

  if (role === "ADMIN") {
    return (
      <AdminDashboardView
        data={data || {}}
        error={error}
        lastUpdated={lastUpdated}
        navigate={navigate}
        onPeriodChange={setTrafficPeriod}
        onRefresh={() => setRefreshKey((value) => value + 1)}
        period={trafficPeriod}
        refreshing={refreshing}
        userName={userName}
      />
    );
  }

  return (
    <div className="dashboard-page">
      <main className="dashboard-main-content">
        {/* Dashboard header */}
        <div className="dashboard-header">
          <div>
            <span className="dashboard-label">
              SIMS MANAGEMENT SYSTEM
            </span>

            <h2>Dashboard</h2>

            <p>
              Your dashboard highlights the responsibilities and academic workload attached to your SIMS account.
            </p>
          </div>
          <span className="role-badge">{role}</span>
        </div>

        {error && (
          <div className="error-card dashboard-inline-error">
            <div className="error-icon">!</div>

            <div>
              <h3>
                Some dashboard information is unavailable
              </h3>
              <p>{error}</p>
            </div>
          </div>
        )}

        <DashboardWorkPanel role={role} work={data?.work} navigate={navigate} />

        {/* System overview */}
        {role === "REGISTRAR" && <section className="dashboard-section">
          <div className="section-heading">
            <div>
              <h3>System Overview</h3>
              <p>
                Current academic and system statistics
              </p>
            </div>
          </div>

          <div className="stats-grid">
            <StatCard
              title="Active Students"
              value={summary.activeStudents}
              icon="👨‍🎓"
              color="blue"
            />

            <StatCard
              title="Active Courses"
              value={summary.activeCourses}
              icon="📚"
              color="purple"
            />

            <StatCard
              title="Current Enrollments"
              value={summary.currentEnrollments}
              icon="📋"
              color="green"
            />

            <StatCard
              title="Grades Entered"
              value={summary.totalGrades}
              icon="🎓"
              color="orange"
            />

            <StatCard
              title="Active Users"
              value={summary.activeUsers}
              icon="👥"
              color="red"
            />
          </div>
        </section>}

        {/* Freshman admission status */}
        {isStudent && (
          <section className="dashboard-section admission-dashboard-section">
            <div className="section-heading admission-dashboard-heading">
              <div>
                <span className="admission-section-eyebrow">
                  UNIVERSITY ADMISSION
                </span>

                <h3>Freshman Admission Status</h3>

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
                  onClick={() => loadAdmissionStatus(false)}
                  disabled={
                    admissionLoading || admissionRefreshing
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
                application={admissionApplication}
              />
            ) : admissionError ? (
              <div className="admission-status-card admission-status-error">
                <div className="admission-status-symbol">!</div>

                <div>
                  <span className="admission-status-label">
                    ADMISSION STATUS
                  </span>

                  <strong>
                    Unable to load your application status
                  </strong>

                  <p>{admissionError}</p>

                  <button
                    type="button"
                    className="admission-inline-retry"
                    onClick={() => loadAdmissionStatus(false)}
                  >
                    Try Again
                  </button>
                </div>
              </div>
            ) : (
              <FreshmanAdmissionStatusCard application={null} />
            )}
          </section>
        )}

        {/* Student academic placement */}
        {isStudent && (
          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <h3>My Academic Placement</h3>

                <p>
                  Your current university academic structure
                </p>
              </div>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="section-action-button"
                  onClick={() => navigate("/registration")}
                >
                  Semester Registration →
                </button>
                <button
                  type="button"
                  className="section-action-button"
                  onClick={() => navigate("/student-academic")}
                >
                  View Details →
                </button>
              </div>
            </div>

            {academicLoading ? (
              <div className="academic-loading-card">
                <div className="loading-spinner small"></div>

                <span>Loading academic placement...</span>
              </div>
            ) : academicError ? (
              <div className="academic-error-card">
                <div>
                  <strong>
                    Academic placement unavailable
                  </strong>

                  <p>{academicError}</p>
                </div>

                <button
                  type="button"
                  onClick={loadAcademicPlacement}
                >
                  Retry
                </button>
              </div>
            ) : (
              <StudentAcademicCard
                placement={academicPlacement}
                studentId={
                  admissionProfile?.studentId ||
                  admissionProfile?.student?.studentId ||
                  currentUser?.studentId ||
                  currentUser?.student?.studentId ||
                  null
                }
                onOpen={() => navigate("/student-academic")}
              />
            )}
          </section>
        )}

        {/* Student academic performance */}
        {role === "STUDENT" && data.student?.linked && (
          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <h3>My Academic Overview</h3>

                <p>
                  GPA uses approved grades across semesters; the current-term load is listed above.
                </p>
              </div>

              <button
                type="button"
                className="section-action-button"
                onClick={() => navigate("/grades")}
              >
                View Grades →
              </button>
            </div>

            <div className="stats-grid">
              <StatCard
                title="Current Courses"
                value={data.student.currentCourseCount}
                icon="📚"
                color="blue"
              />

              <StatCard
                title="Course Records"
                value={data.student.totalCourseCount}
                icon="📖"
                color="purple"
              />

              <StatCard
                title="Graded Courses"
                value={data.student.gradedCourseCount}
                icon="✅"
                color="green"
              />

              <StatCard
                title="Cumulative GPA"
                value={Number(
                  data.student.cumulativeGPA || 0
                ).toFixed(2)}
                icon="⭐"
                color="orange"
              />
            </div>

          </section>
        )}

        {/* Staff registration activity */}
        {["ADMIN", "REGISTRAR"].includes(role) && data.academic && (
          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <h3>Recent Registration Activity</h3>

                <p>
                  Latest student enrollment activity
                </p>
              </div>

              <button
                type="button"
                className="section-action-button"
                onClick={() => navigate("/registration")}
              >
                Registration →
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
                  data.academic.recentEnrollments || []
                ).map((item) => [
                  `${item.student?.firstName || ""} ${
                    item.student?.lastName || ""
                  }`.trim(),
                  item.course?.courseCode || "-",
                  item.semester,
                  item.year,
                  item.status,
                ])}
              />
            </div>
          </section>
        )}

        {/* Academic management */}
        {canManageAcademic && (
          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <h3>Academic Management</h3>

                <p>
                  Manage university academic structure and
                  student placement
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
                🎓
              </div>

              <div className="academic-management-content">
                <h3>
                  College → Department → Program → Curriculum
                </h3>

                <p>
                  Maintain the academic hierarchy and assign
                  students to the correct academic program
                  and curriculum.
                </p>

                <div className="academic-flow">
                  <FlowStep number="01" label="College" />
                  <FlowArrow />
                  <FlowStep number="02" label="Department" />
                  <FlowArrow />
                  <FlowStep number="03" label="Program" />
                  <FlowArrow />
                  <FlowStep number="04" label="Curriculum" />
                </div>
              </div>

              <div className="academic-management-actions">
                <button
                  type="button"
                  onClick={() => navigate("/academic-structure")}
                >
                  Academic Structure
                  <span>→</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/student-academic")}
                >
                  Student Placement
                  <span>→</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {role === "COLLEAGUE_DEAN" ? (
          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <h3>College administration</h3>
                <p>Manage department leadership within your assigned college.</p>
              </div>
            </div>
            <div className="quick-access-grid">
              <QuickAction
                icon="🏛️"
                title="Department Head Management"
                description="Assign or update department heads in your college"
                path="/college/department-head-management"
                navigate={navigate}
              />
            </div>
          </section>
        ) : ["ADMIN", "REGISTRAR"].includes(role) ? (
        <section className="dashboard-section">
          <div className="section-heading">
            <div>
              <h3>Quick Access</h3>

              <p>
                Frequently used SIMS services
              </p>
            </div>
          </div>

          <div className="quick-access-grid">
            <QuickAction
              icon="📚"
              title="Courses"
              description="Manage and view courses"
              path="/courses"
              navigate={navigate}
            />

            <QuickAction
              icon="📋"
              title="Registration"
              description="Course registration"
              path="/registration"
              navigate={navigate}
            />

            <QuickAction
              icon="🎓"
              title="Grades"
              description="Academic grades"
              path="/grades"
              navigate={navigate}
            />

            <QuickAction
              icon="📄"
              title="Transcripts"
              description="Student transcripts"
              path="/transcripts"
              navigate={navigate}
            />

            <QuickAction
              icon="🎓"
              title="Graduation"
              description="Graduation progress"
              path="/graduation"
              navigate={navigate}
            />

            <QuickAction
              icon="🏛️"
              title="Academic Structure"
              description="College and curriculum"
              path="/academic-structure"
              navigate={navigate}
            />
          </div>
        </section>
        ) : null}

        {/* Footer */}
        <footer className="dashboard-footer">
          <span>
            Student Information Management System
          </span>

          <span>Mekdela Amba University</span>

          <span>
            © {new Date().getFullYear()}
          </span>
        </footer>
      </main>
    </div>
  );
}

function AdminDashboardView({
  data,
  error,
  lastUpdated,
  navigate,
  onPeriodChange,
  onRefresh,
  period,
  refreshing,
  userName,
}) {
  const summary = data?.summary || {};
  const activity = data?.activity?.buckets || [];
  const recentEnrollments = data?.academic?.recentEnrollments || [];
  const metrics = [
    {
      label: "Active Students",
      value: summary.activeStudents,
      activityKey: "students",
      caption: "New student records",
      color: "violet",
      icon: "♟",
    },
    {
      label: "Current Enrollments",
      value: summary.currentEnrollments,
      activityKey: "enrollments",
      caption: "New registrations",
      color: "blue",
      icon: "▤",
    },
    {
      label: "Active Courses",
      value: summary.activeCourses,
      activityKey: "courses",
      caption: "New courses",
      color: "amber",
      icon: "▣",
    },
    {
      label: "Active Users",
      value: summary.activeUsers,
      activityKey: "users",
      caption: "New accounts",
      color: "rose",
      icon: "♙",
    },
  ];
  const rangeLabel = period === "day"
    ? "Last 7 days"
    : period === "year"
      ? "Last 5 years"
      : "Last 7 months";

  return (
    <div className="admin-dashboard-view">
      <div className="admin-dashboard-breadcrumb">
        <NavLink to="/dashboard">Home</NavLink>
        <span>/</span>
        <strong>Dashboard</strong>
      </div>

      <header className="admin-dashboard-heading">
        <div>
          <span className="admin-dashboard-eyebrow">SIMS ADMINISTRATION</span>
          <h1>Dashboard</h1>
          <p>Welcome back, {userName}. Here’s your university overview.</p>
        </div>
        <div className="admin-dashboard-updated">
          <span className="admin-live-indicator" />
          <div>
            <strong>Live system data</strong>
            <small>
              {lastUpdated
                ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : "Loading latest data"}
            </small>
          </div>
        </div>
      </header>

      {error && (
        <div className="admin-dashboard-error" role="alert">
          <strong>Dashboard data could not be refreshed.</strong>
          <span>{error}</span>
        </div>
      )}

      <DashboardWorkPanel role="ADMIN" work={data?.work} navigate={navigate} />

      <section className="admin-metrics-grid" aria-label="System metrics">
        {metrics.map((metric) => (
          <AdminMetricCard
            key={metric.label}
            {...metric}
            activity={activity.map((bucket) => bucket[metric.activityKey] || 0)}
            period={period}
          />
        ))}
      </section>

      <section className="admin-traffic-panel">
        <div className="admin-traffic-heading">
          <div>
            <span className="admin-panel-eyebrow">SYSTEM ACTIVITY</span>
            <h2>Traffic</h2>
            <p>{rangeLabel} · enrollments and grades created in this period</p>
          </div>

          <div className="admin-traffic-controls">
            <div className="admin-period-switch" role="group" aria-label="Traffic range">
              {[
                ["day", "Day"],
                ["month", "Month"],
                ["year", "Year"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={period === value ? "active" : ""}
                  aria-pressed={period === value}
                  onClick={() => onPeriodChange(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="admin-refresh-button"
              onClick={onRefresh}
              disabled={refreshing}
              aria-label="Refresh dashboard data"
              title="Refresh dashboard data"
            >
              <span className={refreshing ? "is-refreshing" : ""}>↻</span>
            </button>
          </div>
        </div>

        <AdminTrafficChart buckets={activity} />
      </section>

      <section className="admin-dashboard-bottom-grid">
        <div className="admin-dashboard-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Recent Enrollments</h2>
              <p>Most recently created student course registrations</p>
            </div>
            <button type="button" onClick={() => navigate("/registration")}>
              View all
            </button>
          </div>

          {recentEnrollments.length ? (
            <div className="admin-recent-table-wrap">
              <table className="admin-recent-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course</th>
                    <th>Term</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {recentEnrollments.map((enrollment) => (
                    <tr key={enrollment.id}>
                      <td>
                        <strong>
                          {`${enrollment.student?.firstName || ""} ${enrollment.student?.lastName || ""}`.trim() || "Student"}
                        </strong>
                        <small>{enrollment.student?.studentId || "—"}</small>
                      </td>
                      <td>
                        <strong>{enrollment.course?.courseCode || "—"}</strong>
                        <small>{enrollment.course?.courseName || "Course"}</small>
                      </td>
                      <td>{enrollment.semester || "—"} {enrollment.year || ""}</td>
                      <td>{formatDashboardDate(enrollment.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty-state">No enrollment activity yet.</div>
          )}
        </div>

        <div className="admin-dashboard-panel admin-quick-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Quick Access</h2>
              <p>Jump to common administration tasks</p>
            </div>
          </div>
          <div className="admin-quick-links">
            <AdminQuickLink to="/students" icon="♟" label="Students" />
            <AdminQuickLink to="/courses" icon="▣" label="Courses" />
            <AdminQuickLink to="/users" icon="♙" label="User management" />
            <AdminQuickLink to="/reports" icon="▥" label="Reports" />
          </div>
          <div className="admin-grades-summary">
            <span>Grades recorded</span>
            <strong>{formatAdminNumber(summary.totalGrades)}</strong>
          </div>
        </div>
      </section>
    </div>
  );
}

function AdminMetricCard({
  label,
  value,
  activity,
  caption,
  color,
  icon,
  period,
}) {
  const activityTotal = activity.reduce(
    (total, value) => total + Number(value || 0),
    0
  );

  return (
    <article className={`admin-metric-card ${color}`}>
      <div className="admin-metric-top">
        <span>{label}</span>
        <span className="admin-metric-icon" aria-hidden="true">{icon}</span>
      </div>
      <strong className="admin-metric-value">{formatAdminNumber(value)}</strong>
      <div className="admin-metric-bottom">
        <span>
          <strong>{formatAdminNumber(activityTotal)}</strong> {caption.toLowerCase()} · {period}
        </span>
        <AdminSparkline values={activity} />
      </div>
    </article>
  );
}

function AdminSparkline({ values }) {
  const width = 120;
  const height = 34;
  const max = Math.max(1, ...values.map((value) => Number(value || 0)));
  const points = values.map((value, index) => {
    const x = values.length <= 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = height - 3 - (Number(value || 0) / max) * (height - 8);
    return `${x},${y}`;
  }).join(" ");

  return (
    <svg className="admin-sparkline" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline points={points || `0,${height - 3} ${width},${height - 3}`} />
    </svg>
  );
}

function AdminTrafficChart({ buckets }) {
  const width = 1000;
  const height = 300;
  const left = 52;
  const right = 18;
  const top = 20;
  const bottom = 44;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const enrollmentValues = buckets.map((bucket) => Number(bucket.enrollments || 0));
  const gradeValues = buckets.map((bucket) => Number(bucket.grades || 0));
  const axisMax = Math.max(
    4,
    Math.ceil(Math.max(0, ...enrollmentValues, ...gradeValues) / 4) * 4
  );
  const x = (index) => left + (
    buckets.length <= 1 ? plotWidth / 2 : (index / (buckets.length - 1)) * plotWidth
  );
  const y = (value) => top + plotHeight - (value / axisMax) * plotHeight;
  const enrollmentPoints = enrollmentValues.map((value, index) => `${x(index)},${y(value)}`).join(" ");
  const gradePoints = gradeValues.map((value, index) => `${x(index)},${y(value)}`).join(" ");
  const areaPoints = buckets.length
    ? `${left},${top + plotHeight} ${enrollmentPoints} ${x(buckets.length - 1)},${top + plotHeight}`
    : "";

  return (
    <div className="admin-traffic-chart-wrap">
      <svg
        className="admin-traffic-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Enrollment and grade activity over the selected period"
      >
        <defs>
          <linearGradient id="adminEnrollmentArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#3298f0" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#3298f0" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const gridY = top + plotHeight * fraction;
          const value = Math.round(axisMax * (1 - fraction));
          return (
            <g key={fraction}>
              <line className="admin-chart-gridline" x1={left} x2={width - right} y1={gridY} y2={gridY} />
              <text className="admin-chart-axis-label" x={left - 12} y={gridY + 4} textAnchor="end">
                {value}
              </text>
            </g>
          );
        })}
        {areaPoints && <polygon points={areaPoints} fill="url(#adminEnrollmentArea)" />}
        {buckets.length > 0 && (
          <>
            <polyline className="admin-chart-enrollments" points={enrollmentPoints} />
            <polyline className="admin-chart-grades" points={gradePoints} />
            {buckets.map((bucket, index) => (
              <g key={`${bucket.label}-${index}`}>
                <circle className="admin-chart-dot-enrollments" cx={x(index)} cy={y(enrollmentValues[index])} r="3.5">
                  <title>{bucket.label}: {enrollmentValues[index]} enrollments</title>
                </circle>
                <circle className="admin-chart-dot-grades" cx={x(index)} cy={y(gradeValues[index])} r="3">
                  <title>{bucket.label}: {gradeValues[index]} grades</title>
                </circle>
                <text className="admin-chart-x-label" x={x(index)} y={height - 13} textAnchor="middle">
                  {bucket.label}
                </text>
              </g>
            ))}
          </>
        )}
      </svg>
      <div className="admin-chart-legend">
        <span><i className="enrollments" />Enrollments ({formatAdminNumber(enrollmentValues.reduce((sum, value) => sum + value, 0))})</span>
        <span><i className="grades" />Grades entered ({formatAdminNumber(gradeValues.reduce((sum, value) => sum + value, 0))})</span>
      </div>
    </div>
  );
}

function AdminQuickLink({ to, icon, label }) {
  return (
    <NavLink className="admin-quick-link" to={to}>
      <span>{icon}</span>
      <strong>{label}</strong>
      <b aria-hidden="true">→</b>
    </NavLink>
  );
}

function formatAdminNumber(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number.toLocaleString() : "0";
}

/*
 * Freshman Admission Status Card
 */
function FreshmanAdmissionStatusCard({ application }) {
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

            <h3>{current.title}</h3>
          </div>

          <span className="admission-status-badge">
            {status.replace("_", " ")}
          </span>
        </div>

        <p>{current.message}</p>

        {status === "REJECTED" &&
          application?.rejectionReason && (
            <div className="admission-rejection-reason">
              <strong>Reason for rejection</strong>
              <p>{application.rejectionReason}</p>
            </div>
          )}

        {application && (
          <div className="admission-status-meta">
            <div>
              <span>Application Number</span>

              <strong>
                {application.applicationNumber || "Not assigned"}
              </strong>
            </div>

            <div>
              <span>Submitted</span>

              <strong>
                {formatDashboardDate(application.submittedAt)}
              </strong>
            </div>

            <div>
              <span>Reviewed</span>

              <strong>
                {formatDashboardDate(application.reviewedAt)}
              </strong>
            </div>
          </div>
        )}

        {status === "PENDING" && (
          <div className="admission-status-notice">
            <strong>What happens next?</strong>

            <span>
              The Registrar or authorized university officer
              will review your submitted information and
              documents. You do not need to submit the
              application again. This status will update
              automatically after a decision.
            </span>
          </div>
        )}

        {status === "APPROVED" && (
          <div className="admission-status-notice admission-status-notice-approved">
            <strong>Admission confirmed</strong>

            <span>
              Your admission is approved. Your student account
              is active and you can continue using the academic
              services available to you.
            </span>
          </div>
        )}

        {status === "REJECTED" && (
          <div className="admission-status-notice admission-status-notice-rejected">
            <strong>Contact the Registrar</strong>

            <span>
              Review the rejection reason above and contact
              the appropriate university office if you need
              clarification or further instructions.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/*
 * Format Admission Date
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
 * Student Academic Card
 */
function StudentAcademicCard({
  placement,
  studentId: officialStudentId,
  onOpen,
}) {
  const student = placement?.student || {};

  const displayStudentId =
    student.studentId || officialStudentId || "Student";

  const academic = placement?.academic || {};
  const college = academic.college || {};
  const department = academic.department || {};
  const program = academic.program || {};
  const curriculum = academic.curriculum || {};

  const placed = Boolean(
    academic.programId && academic.curriculumId
  );

  return (
    <div className="student-academic-card">
      <div className="student-academic-card-header">
        <div className="student-academic-avatar">
          🎓
        </div>

        <div className="student-academic-heading">
          <span>{displayStudentId}</span>

          <h3>{student.fullName || "Student"}</h3>

          <p>Current academic placement</p>
        </div>

        <span
          className={
            placed
              ? "academic-placement-status placed"
              : "academic-placement-status not-placed"
          }
        >
          {placed ? "PLACED" : "NOT PLACED"}
        </span>
      </div>

      <div className="student-academic-hierarchy">
        <AcademicPlacementItem
          label="College"
          code={college.code}
          value={college.name || "Not assigned"}
        />

        <AcademicPlacementItem
          label="Department"
          code={department.code}
          value={department.name || "Not assigned"}
        />

        <AcademicPlacementItem
          label="Program"
          code={program.code}
          value={program.name || "Not assigned"}
        />

        <AcademicPlacementItem
          label="Curriculum"
          code={
            curriculum.version
              ? `Version ${curriculum.version}`
              : undefined
          }
          value={curriculum.name || "Not assigned"}
        />
      </div>

      {curriculum.id && (
        <div className="academic-credit-row">
          <div>
            <span>Curriculum Credits</span>

            <strong>
              {curriculum.totalCredits ?? 0}
            </strong>
          </div>

          <div>
            <span>Minimum Graduation</span>

            <strong>
              {curriculum.minimumGraduationCredits ?? 0}
            </strong>
          </div>

          <div>
            <span>Curriculum Status</span>

            <strong>{curriculum.status || "—"}</strong>
          </div>
        </div>
      )}

      <div className="academic-card-footer">
        <span>
          View your complete College, Department, Program
          and Curriculum.
        </span>

        <button type="button" onClick={onOpen}>
          View Academic Profile →
        </button>
      </div>
    </div>
  );
}

/*
 * Academic Placement Item
 */
function AcademicPlacementItem({
  label,
  code,
  value,
}) {
  return (
    <div className="academic-placement-item">
      <span>{label}</span>
      <strong>{value}</strong>

      {code && <small>{code}</small>}
    </div>
  );
}

/*
 * Flow Step
 */
function FlowStep({ number, label }) {
  return (
    <div className="flow-step">
      <span>{number}</span>
      <strong>{label}</strong>
    </div>
  );
}

/*
 * Flow Arrow
 */
function FlowArrow() {
  return (
    <span className="flow-arrow">
      →
    </span>
  );
}

/*
 * Quick Action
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
      onClick={() => navigate(path)}
    >
      <span className="quick-access-icon">{icon}</span>

      <span className="quick-access-content">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>

      <span className="quick-access-arrow">→</span>
    </button>
  );
}

/*
 * Sidebar
 */
function StatCard({
  title,
  value,
  icon,
  color,
}) {
  return (
    <div className={`stat-card ${color}`}>
      <div className="stat-card-top">
        <div className="stat-icon">{icon}</div>
        <span className="stat-title">{title}</span>
      </div>

      <div className="stat-value">{value ?? 0}</div>

      <div className="stat-card-line"></div>
    </div>
  );
}

/*
 * Table
 */
function SimpleTable({
  columns,
  rows,
}) {
  if (!rows || rows.length === 0) {
    return (
      <div className="empty-table">
        <div className="empty-icon">📭</div>

        <h4>No records available</h4>

        <p>
          There are currently no records to display.
        </p>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="dashboard-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((value, valueIndex) => {
                const isStatus = [
                  "Active",
                  "Inactive",
                  "Pending",
                  "APPROVED",
                  "ENROLLED",
                ].includes(value);

                return (
                  <td key={valueIndex}>
                    {isStatus ? (
                      <span
                        className={`status-badge ${String(
                          value
                        ).toLowerCase()}`}
                      >
                        {value}
                      </span>
                    ) : (
                      value ?? "-"
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default Dashboard;
