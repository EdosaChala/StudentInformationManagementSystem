import React, { useEffect, useMemo, useState } from "react";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";
import {
  applyForGraduation,
  getGraduationApplications,
  getMyGraduationApplication,
  getMyGraduationEligibility,
  refreshGraduationEligibility,
  updateGraduationStatus,
} from "../services/graduationApi";

function getCurrentUser() {
  try {
    const raw =
      localStorage.getItem("sims_user") ||
      localStorage.getItem("currentUser") ||
      localStorage.getItem("user") ||
      sessionStorage.getItem("currentUser") ||
      sessionStorage.getItem("user");

    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getRole() {
  const user = getCurrentUser();

  return (
    user?.role ||
    localStorage.getItem("role") ||
    sessionStorage.getItem("role") ||
    ""
  ).toUpperCase();
}

function formatNumber(value) {
  return Number(value || 0).toFixed(2);
}

function statusClass(status) {
  return String(status || "")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

const STATUS_TRANSITIONS = {
  APPLIED: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["APPROVED", "REJECTED"],
  APPROVED: ["COMPLETED"],
  REJECTED: ["APPLIED", "UNDER_REVIEW"],
  COMPLETED: [],
};

const ROLE_STATUS_PERMISSIONS = {
  ADMIN: [
    "APPLIED",
    "UNDER_REVIEW",
    "APPROVED",
    "REJECTED",
    "COMPLETED",
  ],
  REGISTRAR: [
    "UNDER_REVIEW",
    "APPROVED",
    "REJECTED",
    "COMPLETED",
  ],
  DEPARTMENT_HEAD: [
    "UNDER_REVIEW",
    "APPROVED",
    "REJECTED",
  ],
};

function getAvailableStatuses(role, currentStatus) {
  const normalizedRole = String(role || "").toUpperCase();
  const allowedStatuses = ROLE_STATUS_PERMISSIONS[normalizedRole] || [];
  const normalizedStatus = String(currentStatus || "").toUpperCase();

  if (normalizedRole === "ADMIN") {
    return allowedStatuses;
  }

  return (STATUS_TRANSITIONS[normalizedStatus] || []).filter((status) =>
    allowedStatuses.includes(status)
  );
}

function formatStatus(status) {
  return String(status || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function Graduation() {
  const [role] = useState(getRole());

  const isStaff = useMemo(
    () =>
      ["ADMIN", "REGISTRAR", "DEPARTMENT_HEAD"].includes(role),
    [role]
  );

  const [eligibility, setEligibility] = useState(null);
  const [myApplication, setMyApplication] = useState(null);
  const [applications, setApplications] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [notes, setNotes] = useState("");

  async function loadStudentData() {
    setError("");

    const [eligibilityResponse, applicationResponse] =
      await Promise.all([
        getMyGraduationEligibility(),
        getMyGraduationApplication(),
      ]);

    setEligibility(eligibilityResponse.data);
    setMyApplication(applicationResponse.data);
  }

  async function loadStaffData() {
    setError("");

    const response = await getGraduationApplications();

    setApplications(response.data || []);
  }

  async function load() {
    try {
      setLoading(true);

      if (isStaff) {
        await loadStaffData();
      } else {
        await loadStudentData();
      }
    } catch (err) {
      setError(err.message || "Failed to load graduation information.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [isStaff]);

  async function handleApply() {
    try {
      setSaving(true);
      setError("");
      setMessage("");

      const response = await applyForGraduation(notes);

      setMyApplication(response.data);
      setMessage(response.message || "Application submitted successfully.");

      await loadStudentData();
    } catch (err) {
      setError(err.message || "Failed to submit application.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id, status) {
    const note = window.prompt(
      "Optional review note:",
      ""
    );

    if (note === null) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const response = await updateGraduationStatus(
        id,
        status,
        note
      );

      setMessage(response.message || "Status updated.");

      await loadStaffData();
    } catch (err) {
      setError(err.message || "Failed to update application.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRefresh(id) {
    try {
      setSaving(true);
      setError("");
      setMessage("");

      const response = await refreshGraduationEligibility(id);

      setMessage(
        response.message || "Eligibility refreshed successfully."
      );

      await loadStaffData();
    } catch (err) {
      setError(err.message || "Failed to refresh eligibility.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.spinner}>⟳</div>
          <h3>Loading Graduation Module</h3>
          <p>Please wait...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <div style={styles.eyebrow}>SIMS • ACADEMIC SERVICES</div>
          <h1 style={styles.title}>Graduation Management</h1>
          <p style={styles.subtitle}>
            Graduation eligibility, applications, academic completion
            and final approval.
          </p>
        </div>

        <div style={styles.roleBadge}>
          {role || "USER"}
        </div>
      </div>

      {error && (
        <div style={styles.error}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {message && (
        <div style={styles.success}>
          {message}
        </div>
      )}

      {!isStaff ? (
        <StudentGraduationView
          eligibility={eligibility}
          application={myApplication}
          notes={notes}
          setNotes={setNotes}
          saving={saving}
          onApply={handleApply}
        />
      ) : (
        <StaffGraduationView
          applications={applications}
          role={role}
          saving={saving}
          onStatusChange={handleStatusChange}
          onRefresh={handleRefresh}
        />
      )}
    </div>
  );
}

function StudentGraduationView({
  eligibility,
  application,
  notes,
  setNotes,
  saving,
  onApply,
}) {
  const missingCourses = eligibility?.missingCourses || [];

  return (
    <>
      <div style={styles.statsGrid}>
        <StatCard
          label="Required Credits"
          value={formatNumber(eligibility?.requiredCredits)}
          icon="🎓"
        />

        <StatCard
          label="Earned Credits"
          value={formatNumber(eligibility?.earnedCredits)}
          icon="✅"
        />

        <StatCard
          label="Remaining Credits"
          value={formatNumber(eligibility?.remainingCredits)}
          icon="📚"
        />

        <StatCard
          label="Completion"
          value={`${formatNumber(
            eligibility?.completionPercentage
          )}%`}
          icon="📊"
        />
      </div>

      <div style={styles.mainGrid}>
        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>
                Graduation Eligibility
              </h2>

              <p style={styles.cardSubtitle}>
                {eligibility?.program?.name ||
                  "Program not assigned"}
              </p>
            </div>

            <span
              style={{
                ...styles.status,
                ...(eligibility?.eligible
                  ? styles.statusEligible
                  : styles.statusNotEligible),
              }}
            >
              {eligibility?.eligible
                ? "ELIGIBLE"
                : "NOT ELIGIBLE"}
            </span>
          </div>

          <div style={styles.infoGrid}>
            <InfoItem
              label="Program"
              value={
                eligibility?.program?.name || "Not assigned"
              }
            />

            <InfoItem
              label="Degree Level"
              value={
                eligibility?.program?.degreeLevel || "N/A"
              }
            />

            <InfoItem
              label="Curriculum"
              value={
                eligibility?.curriculum?.name || "Not assigned"
              }
            />

            <InfoItem
              label="Curriculum Version"
              value={
                eligibility?.curriculum?.version || "N/A"
              }
            />
          </div>

          <div style={styles.reasonBox}>
            <strong>Eligibility Status</strong>
            <p>{eligibility?.reason || "No information."}</p>
          </div>
        </section>

        <section style={styles.card}>
          <h2 style={styles.cardTitle}>Application</h2>

          {application ? (
            <div>
              <div style={styles.applicationStatus}>
                <span>Current Status</span>

                <span
                  style={{
                    ...styles.status,
                    ...getApplicationStatusStyle(
                      application.status
                    ),
                  }}
                >
                  {application.status}
                </span>
              </div>

              <div style={styles.infoGrid}>
                <InfoItem
                  label="Application ID"
                  value={application.id}
                />

                <InfoItem
                  label="Applied"
                  value={
                    application.applicationDate
                      ? new Date(
                          application.applicationDate
                        ).toLocaleDateString()
                      : "N/A"
                  }
                />

                <InfoItem
                  label="Earned Credits"
                  value={formatNumber(
                    application.earnedCredits
                  )}
                />

                <InfoItem
                  label="Completion"
                  value={`${formatNumber(
                    application.completionPercentage
                  )}%`}
                />
              </div>
            </div>
          ) : (
            <div style={styles.emptyState}>
              <div style={styles.emptyIcon}>🎓</div>
              <h3>No Graduation Application</h3>
              <p>
                You have not submitted a graduation application.
              </p>

              {eligibility?.eligible && (
                <>
                  <textarea
                    value={notes}
                    onChange={(e) =>
                      setNotes(e.target.value)
                    }
                    placeholder="Optional note..."
                    style={styles.textarea}
                  />

                  <button
                    disabled={saving}
                    onClick={onApply}
                    style={styles.primaryButton}
                  >
                    {saving
                      ? "Submitting..."
                      : "Submit Graduation Application"}
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <div>
            <h2 style={styles.cardTitle}>
              Required Course Completion
            </h2>
            <p style={styles.cardSubtitle}>
              Required curriculum courses
            </p>
          </div>

          <span style={styles.courseCount}>
            {missingCourses.length} missing
          </span>
        </div>

        {missingCourses.length === 0 ? (
          <div style={styles.completeBanner}>
            <strong>All required courses completed.</strong>
            <span>
              No missing required courses were detected.
            </span>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Course</th>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Credits</th>
                  <th style={styles.th}>Year</th>
                  <th style={styles.th}>Semester</th>
                  <th style={styles.th}>Status</th>
                </tr>
              </thead>

              <tbody>
                {missingCourses.map((course) => (
                  <tr key={course.courseId}>
                    <td style={styles.td}>
                      <strong>{course.courseCode}</strong>
                    </td>

                    <td style={styles.td}>
                      {course.courseName}
                    </td>

                    <td style={styles.td}>
                      {formatNumber(course.credits)}
                    </td>

                    <td style={styles.td}>
                      Year {course.yearLevel}
                    </td>

                    <td style={styles.td}>
                      {course.semester}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.status,
                          ...styles.statusNotEligible,
                        }}
                      >
                        {course.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function StaffGraduationView({
  applications,
  role,
  saving,
  onStatusChange,
  onRefresh,
}) {
  const applicationPagination = usePagination(applications);
  const [draftStatuses, setDraftStatuses] = useState({});

  function getDraftStatus(application) {
    return draftStatuses[application.id] || application.status;
  }

  function setDraftStatus(id, status) {
    setDraftStatuses((current) => ({
      ...current,
      [id]: status,
    }));
  }

  function submitStatusChange(application) {
    const nextStatus = getDraftStatus(application);

    if (!nextStatus || nextStatus === application.status) {
      return;
    }

    if (
      ["APPROVED", "REJECTED", "COMPLETED"].includes(nextStatus) &&
      !window.confirm(
        `Are you sure you want to mark this application as ${formatStatus(nextStatus)}?`
      )
    ) {
      return;
    }

    onStatusChange(application.id, nextStatus);
  }

  return (
    <>
      <div style={styles.statsGrid}>
        <StatCard
          label="Applications"
          value={applications.length}
          icon="📋"
        />

        <StatCard
          label="Pending"
          value={
            applications.filter(
              (item) =>
                item.status === "APPLIED" ||
                item.status === "UNDER_REVIEW"
            ).length
          }
          icon="⏳"
        />

        <StatCard
          label="Approved"
          value={
            applications.filter(
              (item) => item.status === "APPROVED"
            ).length
          }
          icon="✅"
        />

        <StatCard
          label="Completed"
          value={
            applications.filter(
              (item) => item.status === "COMPLETED"
            ).length
          }
          icon="🎓"
        />
      </div>

      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <div>
            <h2 style={styles.cardTitle}>
              Graduation Applications
            </h2>

            <p style={styles.cardSubtitle}>
              Review, approve and complete student graduation
              applications.
            </p>
          </div>
        </div>

        {applications.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>📋</div>
            <h3>No applications found</h3>
            <p>
              Graduation applications will appear here.
            </p>
          </div>
        ) : (
          <>
<div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>ID</th>
                  <th style={styles.th}>Student ID</th>
                  <th style={styles.th}>Student</th>
                  <th style={styles.th}>Credits</th>
                  <th style={styles.th}>Completion</th>
                  <th style={styles.th}>Eligible</th>
                  <th style={styles.th}>Status</th>
                  <th style={styles.th}>Action</th>
                </tr>
              </thead>

              <tbody>
                {applicationPagination.visibleItems.map((application) => {
                  const student = application.student;

                  return (
                    <tr key={application.id}>
                      <td style={styles.td}>
                        #{application.id}
                      </td>

                      <td style={styles.td}>
                        {student?.studentId || "N/A"}
                      </td>

                      <td style={styles.td}>
                        <strong>
                          {student
                            ? `${student.firstName} ${student.lastName}`
                            : "Unknown"}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        {formatNumber(
                          application.earnedCredits
                        )}
                        /
                        {formatNumber(
                          application.requiredCredits
                        )}
                      </td>

                      <td style={styles.td}>
                        {formatNumber(
                          application.completionPercentage
                        )}
                        %
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.status,
                            ...(application.eligible
                              ? styles.statusEligible
                              : styles.statusNotEligible),
                          }}
                        >
                          {application.eligible
                            ? "YES"
                            : "NO"}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.status,
                            ...getApplicationStatusStyle(
                              application.status
                            ),
                          }}
                        >
                          {application.status}
                        </span>
                      </td>

                      <td style={styles.td}>
                        <div style={styles.actionGroup}>
                          <select
                            value={getDraftStatus(application)}
                            onChange={(event) =>
                              setDraftStatus(
                                application.id,
                                event.target.value
                              )
                            }
                            disabled={saving}
                            aria-label={`Status for graduation application ${application.id}`}
                            style={styles.statusSelect}
                          >
                            <option value={application.status}>
                              {formatStatus(application.status)}
                            </option>
                            {getAvailableStatuses(role, application.status)
                              .filter(
                                (status) => status !== application.status
                              )
                              .map((status) => (
                                <option key={status} value={status}>
                                  {formatStatus(status)}
                                </option>
                              ))}
                          </select>

                          <button
                            disabled={
                              saving ||
                              getDraftStatus(application) ===
                                application.status
                            }
                            onClick={() => submitStatusChange(application)}
                            style={styles.smallButton}
                          >
                            Update
                          </button>

                          <button
                            disabled={saving}
                            onClick={() =>
                              onRefresh(application.id)
                            }
                            style={styles.smallButtonSecondary}
                          >
                            Refresh
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination {...applicationPagination} />
        </>
)}
      </section>
    </>
  );
}

function StatCard({ label, value, icon }) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>{icon}</div>

      <div>
        <div style={styles.statLabel}>{label}</div>
        <div style={styles.statValue}>{value}</div>
      </div>
    </div>
  );
}

function InfoItem({ label, value }) {
  return (
    <div style={styles.infoItem}>
      <div style={styles.infoLabel}>{label}</div>
      <div style={styles.infoValue}>{value}</div>
    </div>
  );
}

function getApplicationStatusStyle(status) {
  switch (status) {
    case "APPROVED":
      return styles.statusEligible;

    case "COMPLETED":
      return styles.statusCompleted;

    case "REJECTED":
      return styles.statusRejected;

    case "UNDER_REVIEW":
      return styles.statusReview;

    default:
      return styles.statusApplied;
  }
}

const styles = {
  page: {
    minHeight: "100vh",
    background:
      "linear-gradient(180deg, #f5f8fc 0%, #ffffff 100%)",
    padding: "30px",
    color: "#172033",
    fontFamily:
      "Inter, Arial, Helvetica, sans-serif",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
  },

  eyebrow: {
    fontSize: "12px",
    fontWeight: "800",
    letterSpacing: "1.5px",
    color: "#2563eb",
    marginBottom: "8px",
  },

  title: {
    margin: 0,
    fontSize: "32px",
    fontWeight: "800",
  },

  subtitle: {
    marginTop: "8px",
    color: "#667085",
    fontSize: "15px",
  },

  roleBadge: {
    background: "#172033",
    color: "#fff",
    borderRadius: "999px",
    padding: "9px 16px",
    fontSize: "12px",
    fontWeight: "800",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "16px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#fff",
    border: "1px solid #e7ebf0",
    borderRadius: "16px",
    padding: "20px",
    display: "flex",
    gap: "14px",
    alignItems: "center",
    boxShadow:
      "0 8px 25px rgba(16, 24, 40, 0.05)",
  },

  statIcon: {
    width: "46px",
    height: "46px",
    borderRadius: "13px",
    background: "#edf4ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
  },

  statLabel: {
    fontSize: "12px",
    color: "#667085",
    fontWeight: "700",
  },

  statValue: {
    marginTop: "4px",
    fontSize: "25px",
    fontWeight: "800",
  },

  mainGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(360px, 1fr))",
    gap: "20px",
    marginBottom: "20px",
  },

  card: {
    background: "#fff",
    border: "1px solid #e7ebf0",
    borderRadius: "18px",
    padding: "22px",
    boxShadow:
      "0 8px 25px rgba(16, 24, 40, 0.05)",
    marginBottom: "20px",
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    marginBottom: "20px",
  },

  cardTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: "800",
  },

  cardSubtitle: {
    margin: "6px 0 0",
    color: "#667085",
    fontSize: "13px",
  },

  status: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "999px",
    padding: "5px 10px",
    fontSize: "10px",
    fontWeight: "800",
    whiteSpace: "nowrap",
  },

  statusEligible: {
    background: "#e9f9ef",
    color: "#147a3e",
  },

  statusNotEligible: {
    background: "#ffefef",
    color: "#b42318",
  },

  statusApplied: {
    background: "#eef4ff",
    color: "#2457c5",
  },

  statusReview: {
    background: "#fff5df",
    color: "#9a6700",
  },

  statusRejected: {
    background: "#ffefef",
    color: "#b42318",
  },

  statusCompleted: {
    background: "#ede9fe",
    color: "#6d28d9",
  },

  infoGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "13px",
  },

  infoItem: {
    padding: "12px",
    borderRadius: "12px",
    background: "#f8fafc",
    border: "1px solid #edf1f5",
  },

  infoLabel: {
    fontSize: "10px",
    color: "#667085",
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: "0.6px",
  },

  infoValue: {
    marginTop: "5px",
    fontSize: "14px",
    fontWeight: "700",
  },

  reasonBox: {
    marginTop: "18px",
    padding: "15px",
    borderRadius: "12px",
    background: "#f5f8ff",
    border: "1px solid #dce7ff",
  },

  applicationStatus: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "18px",
    paddingBottom: "15px",
    borderBottom: "1px solid #edf1f5",
    fontWeight: "700",
  },

  emptyState: {
    textAlign: "center",
    padding: "30px 10px",
    color: "#667085",
  },

  emptyIcon: {
    fontSize: "42px",
    marginBottom: "10px",
  },

  textarea: {
    width: "100%",
    minHeight: "90px",
    marginTop: "15px",
    border: "1px solid #d9dee7",
    borderRadius: "12px",
    padding: "12px",
    resize: "vertical",
    fontFamily: "inherit",
    boxSizing: "border-box",
  },

  primaryButton: {
    width: "100%",
    marginTop: "12px",
    border: 0,
    borderRadius: "12px",
    padding: "13px 16px",
    background: "#2563eb",
    color: "#fff",
    fontWeight: "800",
    cursor: "pointer",
  },

  completeBanner: {
    padding: "16px",
    borderRadius: "12px",
    background: "#effaf3",
    border: "1px solid #cdeed8",
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    color: "#147a3e",
  },

  courseCount: {
    background: "#f2f4f7",
    borderRadius: "999px",
    padding: "6px 10px",
    fontSize: "11px",
    fontWeight: "800",
  },

  tableWrapper: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "850px",
  },

  th: {
    textAlign: "left",
    padding: "12px",
    background: "#f8fafc",
    borderBottom: "1px solid #e7ebf0",
    color: "#475467",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },

  td: {
    padding: "13px 12px",
    borderBottom: "1px solid #edf1f5",
    fontSize: "13px",
  },

  actionGroup: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap",
  },

  statusSelect: {
    minWidth: "132px",
    border: "1px solid #d9dee7",
    borderRadius: "8px",
    padding: "8px 10px",
    background: "#fff",
    color: "#344054",
    fontSize: "11px",
    fontWeight: "700",
    cursor: "pointer",
  },

  smallButton: {
    border: 0,
    borderRadius: "8px",
    padding: "8px 10px",
    background: "#2563eb",
    color: "#fff",
    fontSize: "11px",
    fontWeight: "800",
    cursor: "pointer",
  },

  smallButtonSecondary: {
    border: "1px solid #d9dee7",
    borderRadius: "8px",
    padding: "8px 10px",
    background: "#fff",
    color: "#344054",
    fontSize: "11px",
    fontWeight: "800",
    cursor: "pointer",
  },

  error: {
    background: "#fff0f0",
    border: "1px solid #fecaca",
    color: "#b42318",
    padding: "12px 14px",
    borderRadius: "12px",
    marginBottom: "18px",
  },

  success: {
    background: "#effaf3",
    border: "1px solid #cdeed8",
    color: "#147a3e",
    padding: "12px 14px",
    borderRadius: "12px",
    marginBottom: "18px",
  },

  loadingCard: {
    maxWidth: "420px",
    margin: "100px auto",
    padding: "35px",
    background: "#fff",
    borderRadius: "18px",
    textAlign: "center",
    border: "1px solid #e7ebf0",
  },

  spinner: {
    fontSize: "35px",
    marginBottom: "10px",
  },
};
