import { useCallback, useEffect, useState } from "react";
import "./PenaltyRegistrations.css";

async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem("sims_token");
  const response = await fetch(`http://localhost:5000${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data?.message || "Request failed.");
  return data;
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

async function fetchLateRegistrations(filter) {
  const query = filter !== "ALL" ? `?penaltyStatus=${filter}` : "";
  const [courseData, freshmanData] = await Promise.all([
    apiRequest(`/api/enrollments/late${query}`),
    apiRequest(`/api/freshman/late-registrations${query}`),
  ]);
  const courseEnrollments = Array.isArray(courseData?.enrollments)
    ? courseData.enrollments
    : [];
  const freshmanApplications = Array.isArray(freshmanData?.applications)
    ? freshmanData.applications
    : [];
  const freshmanRows = freshmanApplications.map((application) => ({
    id: `freshman-${application.id}`,
    sourceId: application.id,
    registrationType: "FRESHMAN",
    student: {
      firstName: application.firstName,
      lastName: application.lastName,
      email: application.email,
      studentId: application.applicationNumber || application.nationalId,
    },
    course: { courseCode: "FRESHMAN", courseName: "Freshman Registration" },
    courseSection: { academicTerm: application.academicTerm },
    enrollmentDate: application.submittedAt,
    daysLate: application.daysLate,
    penaltyAmount: application.penaltyAmount,
    penaltyStatus: application.penaltyStatus || "UNPAID",
  }));
  return [...courseEnrollments, ...freshmanRows];
}

function PenaltyRegistrations() {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [updating, setUpdating] = useState(null);

  const loadLateRegistrations = useCallback(async () => {
    try {
      setEnrollments(await fetchLateRegistrations(filter));
    } catch (requestError) {
      console.error(requestError);
      setError(requestError?.message || "Failed to load late registrations.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    let current = true;
    async function loadRecords() {
      try {
        const records = await fetchLateRegistrations(filter);
        if (current) setEnrollments(records);
      } catch (requestError) {
        console.error(requestError);
        if (current) setError(requestError?.message || "Failed to load late registrations.");
      } finally {
        if (current) setLoading(false);
      }
    }
    loadRecords();
    return () => { current = false; };
  }, [filter]);

  const handleUpdateStatus = useCallback(async (enrollmentId, newStatus) => {
    try {
      setUpdating(enrollmentId);
      setError("");
      setSuccess("");
      const enrollment = enrollments.find((item) => item.id === enrollmentId);
      const endpoint = enrollment?.registrationType === "FRESHMAN"
        ? `/api/freshman/applications/${enrollment.sourceId}/penalty-status`
        : `/api/enrollments/${enrollmentId}/penalty-status`;

      await apiRequest(endpoint, {
        method: "PUT",
        body: JSON.stringify({ penaltyStatus: newStatus }),
      });
      setSuccess(`Penalty status updated to ${newStatus} successfully.`);
      setLoading(true);
      await loadLateRegistrations();
    } catch (requestError) {
      console.error(requestError);
      setError(requestError?.message || "Failed to update penalty status.");
    } finally {
      setUpdating(null);
    }
  }, [enrollments, loadLateRegistrations]);

  const unpaidCount = enrollments.filter((item) => item.penaltyStatus === "UNPAID").length;
  const paidCount = enrollments.filter((item) => item.penaltyStatus === "PAID").length;
  const waivedCount = enrollments.filter((item) => item.penaltyStatus === "WAIVED").length;
  const totalPenalty = enrollments
    .filter((item) => item.penaltyStatus === "UNPAID")
    .reduce((sum, item) => sum + Number(item.penaltyAmount || 0), 0);
  const filters = [
    { value: "ALL", label: "All records" },
    { value: "UNPAID", label: "Unpaid" },
    { value: "PAID", label: "Paid" },
    { value: "WAIVED", label: "Waived" },
  ];

  return (
    <main className="penalty-page">
      <header className="penalty-header">
        <div className="penalty-header-copy">
          <div className="penalty-eyebrow"><span /> REGISTRATION OVERSIGHT</div>
          <h1>Penalty Registered Students</h1>
          <p>Review late course and freshman registrations, track penalty balances, and update payment status.</p>
        </div>
        <div className="penalty-header-mark" aria-hidden="true"><PenaltyIcon name="clock" /></div>
      </header>

      {error && <div className="penalty-alert penalty-alert-error" role="alert"><span className="penalty-alert-symbol">!</span><div><strong>Unable to complete the request</strong><p>{error}</p></div><button type="button" aria-label="Dismiss error" onClick={() => setError("")}>×</button></div>}
      {success && <div className="penalty-alert penalty-alert-success" role="status"><span className="penalty-alert-symbol"><PenaltyIcon name="check" /></span><div><strong>Update saved</strong><p>{success}</p></div><button type="button" aria-label="Dismiss success message" onClick={() => setSuccess("")}>×</button></div>}

      <section className="penalty-stats" aria-label="Penalty registration summary">
        <StatCard label="Late registrations" value={loading ? "—" : enrollments.length} icon="records" tone="blue" />
        <StatCard label="Unpaid" value={loading ? "—" : unpaidCount} icon="hourglass" tone="amber" />
        <StatCard label="Paid" value={loading ? "—" : paidCount} icon="check" tone="green" />
        <StatCard label="Waived" value={loading ? "—" : waivedCount} icon="minus" tone="slate" />
        <StatCard label="Outstanding" value={loading ? "—" : `${totalPenalty.toLocaleString()} ETB`} detail="Unpaid penalties" icon="coins" tone="red" />
      </section>

      <section className="penalty-registers" aria-labelledby="penalty-records-title">
        <div className="penalty-toolbar">
          <div className="penalty-toolbar-copy">
            <span className="penalty-kicker">REVIEW QUEUE</span>
            <h2 id="penalty-records-title">Late registration records</h2>
            <p>Use the status filters to focus on the records that need attention.</p>
          </div>
          <div className="penalty-filter-tabs" role="group" aria-label="Filter by penalty status">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`penalty-filter-tab${filter === item.value ? " is-selected" : ""}`}
                aria-pressed={filter === item.value}
                onClick={() => {
                  if (filter === item.value) return;
                  setError("");
                  setLoading(true);
                  setFilter(item.value);
                }}
              >
                {item.value !== "ALL" && <span className={`penalty-filter-dot status-${item.value.toLowerCase()}`} />}
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="penalty-table-frame">
          {loading ? (
            <div className="penalty-state" role="status"><span className="penalty-spinner" /><strong>Loading registration records</strong><p>Connecting to the SIMS records…</p></div>
          ) : enrollments.length === 0 ? (
            <div className="penalty-state penalty-empty"><span className="penalty-empty-icon"><PenaltyIcon name="check" /></span><strong>No late registrations found</strong><p>{filter !== "ALL" ? `There are no ${filter.toLowerCase()} penalties in this filter.` : "All registrations are currently within the recorded deadline."}</p></div>
          ) : (
            <div className="penalty-table-scroll">
              <table className="penalty-table">
                <thead>
                  <tr>
                    <Th>Student</Th><Th>Student ID</Th><Th>Course / type</Th><Th>Academic term</Th><Th>Deadline</Th><Th>Registered</Th><Th>Late by</Th><Th>Penalty</Th><Th>Status</Th><Th>Actions</Th>
                  </tr>
                </thead>
                <tbody>
                  {enrollments.map((enrollment) => {
                    const student = enrollment.student;
                    const course = enrollment.course;
                    const term = enrollment.courseSection?.academicTerm;
                    const isPaid = enrollment.penaltyStatus === "PAID";
                    const isWaived = enrollment.penaltyStatus === "WAIVED";
                    const isUnpaid = enrollment.penaltyStatus === "UNPAID";
                    const isBeingUpdated = updating === enrollment.id;
                    const initials = [student?.firstName, student?.lastName]
                      .filter(Boolean).map((name) => name.charAt(0)).join("").toUpperCase();

                    return (
                      <tr key={enrollment.id} className={isUnpaid ? "is-unpaid" : ""}>
                        <Td><div className="penalty-student"><span className="penalty-avatar">{initials || "S"}</span><div><strong>{[student?.firstName, student?.lastName].filter(Boolean).join(" ") || "Student name unavailable"}</strong><span>{student?.email || "Email not recorded"}</span></div></div></Td>
                        <Td><span className="penalty-id">{student?.studentId || "—"}</span></Td>
                        <Td><div className="penalty-course"><strong>{course?.courseCode || "—"}</strong><span>{course?.courseName || "Course not recorded"}</span></div></Td>
                        <Td><span className="penalty-term">{term ? `${term.academicYear} · Semester ${term.semester}` : "—"}</span></Td>
                        <Td><div className="penalty-deadline"><strong>{formatDate(term?.registrationEnd)}</strong><span>Registration closed</span></div></Td>
                        <Td><span className="penalty-date">{formatDate(enrollment.enrollmentDate)}</span></Td>
                        <Td><span className="penalty-days">{enrollment.daysLate} day{enrollment.daysLate !== 1 ? "s" : ""}</span></Td>
                        <Td><span className={`penalty-amount${isUnpaid ? " is-outstanding" : isPaid ? " is-settled" : ""}`}>{Number(enrollment.penaltyAmount || 0).toLocaleString()} ETB</span></Td>
                        <Td><StatusBadge status={enrollment.penaltyStatus} /></Td>
                        <Td><div className="penalty-actions">
                          {!isPaid && <button className="penalty-action-button action-paid" type="button" disabled={isBeingUpdated} onClick={() => handleUpdateStatus(enrollment.id, "PAID")}><PenaltyIcon name="check" />{isBeingUpdated ? "Saving…" : "Mark paid"}</button>}
                          {isPaid && <button className="penalty-action-button action-unpaid" type="button" disabled={isBeingUpdated} onClick={() => handleUpdateStatus(enrollment.id, "UNPAID")}><PenaltyIcon name="undo" />{isBeingUpdated ? "Saving…" : "Mark unpaid"}</button>}
                          {!isWaived && <button className="penalty-action-button action-waived" type="button" disabled={isBeingUpdated} onClick={() => handleUpdateStatus(enrollment.id, "WAIVED")}>{isBeingUpdated ? "Saving…" : "Waive"}</button>}
                        </div></Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <footer className="penalty-footnote"><span className="penalty-footnote-icon"><PenaltyIcon name="info" /></span><p><strong>Penalty calculation</strong><span>100 ETB per day past the registration deadline.</span></p></footer>
    </main>
  );
}

function StatCard({ label, value, detail, icon, tone }) {
  return <article className={`penalty-stat-card tone-${tone}`}><span className="penalty-stat-icon"><PenaltyIcon name={icon} /></span><div className="penalty-stat-copy"><span className="penalty-stat-label">{label}</span><strong>{value}</strong><small>{detail || "Current records"}</small></div></article>;
}

function Th({ children }) {
  return <th scope="col">{children}</th>;
}

function Td({ children }) {
  return <td>{children}</td>;
}

function StatusBadge({ status }) {
  const config = {
    UNPAID: { label: "Unpaid", tone: "unpaid" },
    PAID: { label: "Paid", tone: "paid" },
    WAIVED: { label: "Waived", tone: "waived" },
  };
  const current = config[status] || config.UNPAID;
  return <span className={`penalty-status-badge status-${current.tone}`}><i />{current.label}</span>;
}

function PenaltyIcon({ name }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" };
  if (name === "clock" || name === "hourglass") return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.2 2" /></svg>;
  if (name === "check") return <svg {...common}><path d="m5 12.5 4.2 4.2L19 7" /></svg>;
  if (name === "minus") return <svg {...common}><path d="M5 12h14" /><circle cx="12" cy="12" r="8.5" /></svg>;
  if (name === "coins") return <svg {...common}><ellipse cx="9" cy="7" rx="5.5" ry="2.5" /><path d="M3.5 7v5c0 1.4 2.5 2.5 5.5 2.5M14.5 7v2M3.5 12v5c0 1.4 2.5 2.5 5.5 2.5M14 12.5c0-1.4 2.5-2.5 5.5-2.5s5.5 1.1 5.5 2.5-2.5 2.5-5.5 2.5-5.5-1.1-5.5-2.5Zm0 0v5c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-5" /></svg>;
  if (name === "undo") return <svg {...common}><path d="M9 14 4 9l5-5" /><path d="M4 9h9a6 6 0 1 1 0 12h-2" /></svg>;
  if (name === "info") return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></svg>;
  return <svg {...common}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9h8M8 13h8M8 17h5" /></svg>;
}

export default PenaltyRegistrations;
