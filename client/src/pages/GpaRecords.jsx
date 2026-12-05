import { useEffect, useMemo, useRef, useState } from "react";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";
import { getAcademicTerms } from "../services/academicTermApi";
import { downloadGpaRecords, getGpaDetail, getGpaRecords, getStudentGpaHistory, saveGpaRecord } from "../services/gpaRecordApi";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function loadStudents() {
  const token = localStorage.getItem("sims_token");
  const response = await fetch(`${API_BASE_URL}/students`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.message || "Failed to load students.");
  return Array.isArray(data) ? data : data.students || data.data || [];
}

function formatNumber(value) {
  return Number(value || 0).toFixed(2);
}

function getStudentIdentity(student) {
  const studentNumber = String(student?.studentId || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (studentNumber) return `student-number:${studentNumber}`;
  const email = String(student?.email || "").trim().toLowerCase();
  if (email) return `email:${email}`;
  const userId = student?.userId || student?.user?.id;
  if (userId) return `user:${userId}`;
  return `record:${student?.id}`;
}

function uniqueStudents(studentRecords) {
  const studentsByIdentity = new Map();
  (studentRecords || []).forEach((student) => {
    const identity = getStudentIdentity(student);
    const existing = studentsByIdentity.get(identity);
    // Prefer the profile with a database ID and the most complete display data.
    const completeness = (record) => [record?.id, record?.studentId, record?.firstName, record?.lastName, record?.email]
      .filter(Boolean).length;
    if (!existing || completeness(student) > completeness(existing)) {
      studentsByIdentity.set(identity, student);
    }
  });
  return Array.from(studentsByIdentity.values());
}

function GpaRecords() {
  const [terms, setTerms] = useState([]);
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [termId, setTermId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const historyRequestId = useRef(0);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadInitialData() {
    try {
      setLoading(true);
      const [termData, studentData] = await Promise.all([getAcademicTerms(), loadStudents()]);
      const nextTerms = termData?.terms || [];
      setTerms(nextTerms);
      setStudents(uniqueStudents(studentData));
      const current = nextTerms.find((term) => term.isCurrent) || nextTerms[0];
      if (current) setTermId(String(current.id));
    } catch (err) {
      setError(err.message || "Failed to load GPA Record data.");
    } finally {
      setLoading(false);
    }
  }

  async function loadRecords() {
    if (!termId) return;
    try {
      const data = await getGpaRecords({ academicTermId: termId });
      setRecords(data.records || []);
    } catch (err) {
      setError(err.message || "Failed to load GPA records.");
    }
  }

  useEffect(() => { loadInitialData(); }, []);
  useEffect(() => { loadRecords(); }, [termId]);
  useEffect(() => {
    if (!studentId || !termId) {
      setDetail(null);
      setDetailLoading(false);
      return undefined;
    }
    let cancelled = false;
    setDetail(null);
    setDetailLoading(true);
    setError("");
    getGpaDetail(studentId, termId)
      .then((data) => { if (!cancelled) { setDetail(data); setRemarks(data.record?.remarks || ""); } })
      .catch((err) => { if (!cancelled) setError(err.message || "Failed to calculate the selected semester GPA."); })
      .finally(() => { if (!cancelled) setDetailLoading(false); });
    return () => { cancelled = true; };
  }, [studentId, termId]);

  const filteredStudents = useMemo(() => {
    const text = search.trim().toLowerCase();
    if (!text) return students;
    return students.filter((student) => `${student.studentId} ${student.firstName} ${student.middleName || ""} ${student.lastName}`.toLowerCase().includes(text));
  }, [students, search]);

  async function selectStudent(value) {
    const requestId = ++historyRequestId.current;
    setStudentId(value);
    setDetail(null);
    setHistory(null);
    setSuccess("");
    if (!value) {
      setHistoryLoading(false);
      return;
    }
    try {
      setHistoryLoading(true);
      setError("");
      const data = await getStudentGpaHistory(value);
      if (requestId === historyRequestId.current) setHistory(data);
    } catch (err) {
      if (requestId === historyRequestId.current) setError(err.message || "Failed to load the student's GPA history.");
    } finally {
      if (requestId === historyRequestId.current) setHistoryLoading(false);
    }
  }

  async function handleSave() {
    if (!studentId || !termId || !detail) return;
    try {
      setSaving(true);
      setError("");
      const data = await saveGpaRecord({ studentId, academicTermId: termId, remarks });
      setDetail(data.detail);
      setSuccess("GPA record saved successfully.");
      await loadRecords();
    } catch (err) {
      setError(err.message || "Failed to save GPA record.");
    } finally {
      setSaving(false);
    }
  }

  async function handleExport(format) {
    try {
      setExporting(format);
      setError("");
      await downloadGpaRecords({ academicTermId: termId, format });
      setSuccess(`${format === "pdf" ? "PDF" : "Excel-compatible CSV"} export downloaded.`);
    } catch (err) {
      setError(err.message || "Failed to export GPA records.");
    } finally {
      setExporting("");
    }
  }

  const selectedTerm = terms.find((term) => String(term.id) === String(termId));
  const recordPagination = usePagination(records, termId);

  if (loading) return <main style={styles.page}><p>Loading GPA Record...</p></main>;

  return (
    <main style={styles.page}>
      <section style={styles.heading}>
        <div>
          <p style={styles.eyebrow}>MEKDELA AMBA UNIVERSITY</p>
          <h1 style={styles.title}>GPA Record</h1>
          <p style={styles.subtitle}>Review a student's course grades, semester GPA, cumulative GPA, and official GPA records.</p>
        </div>
        <div style={styles.badge}>Admin / Registrar</div>
      </section>

      {error && <div style={styles.error}>{error}</div>}
      {success && <div style={styles.success}>{success}</div>}

      <section style={styles.card}>
        <div style={styles.filters}>
          <label style={styles.label}>Academic term<select style={styles.input} value={termId} onChange={(event) => { setTermId(event.target.value); setDetail(null); }}>
            <option value="">Select semester</option>
            {terms.map((term) => <option key={term.id} value={term.id}>{term.academicYear} / Semester {term.semester}{term.isCurrent ? " (Current)" : ""}</option>)}
          </select></label>
          <label style={styles.label}>Search students<input style={styles.input} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Student ID or name" /></label>
          <label style={styles.label}>Student<select style={styles.input} value={studentId} onChange={(event) => selectStudent(event.target.value)}>
            <option value="">Select student</option>
            {filteredStudents.map((student) => <option key={student.id} value={student.id}>{student.studentId} — {student.firstName} {student.lastName}</option>)}
          </select></label>
        </div>
      </section>

      {detailLoading && <section style={styles.card}><p>Calculating course grades and GPA...</p></section>}

      {detail && <section style={styles.report}>
        <div style={styles.reportHeader}><div><h2 style={styles.reportTitle}>Grade Report</h2><p style={styles.muted}>{detail.academicTerm.academicYear} / Semester {detail.academicTerm.semester}</p></div><div style={styles.studentMeta}><strong>{detail.student.firstName} {detail.student.middleName || ""} {detail.student.lastName}</strong><span>Student ID: {detail.student.studentId}</span><span>Gender: {detail.student.gender || "Not recorded"}</span></div></div>
        <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{["Course Title", "Course Code", "Credit", "Number Grade", "Letter Grade", "Grade Point"].map((heading) => <th key={heading} style={styles.th}>{heading}</th>)}</tr></thead><tbody>
          {detail.courses.map((course) => <tr key={course.enrollmentId}><td style={styles.td}>{course.courseName}</td><td style={styles.td}>{course.courseCode}</td><td style={styles.td}>{formatNumber(course.creditHours)}</td><td style={styles.td}>{course.numberGrade === null ? "—" : formatNumber(course.numberGrade)}</td><td style={styles.td}>{course.letterGrade || "—"}</td><td style={styles.td}>{course.qualityPoints === null ? "—" : formatNumber(course.qualityPoints)}</td></tr>)}
          {detail.courses.length === 0 && <tr><td colSpan="6" style={styles.empty}>No course registrations were found for this semester.</td></tr>}
        </tbody></table></div>
        <div style={styles.summaryGrid}><div style={styles.summaryBox}><span>Previous Total</span><strong>{formatNumber(detail.previousCreditHours)} credits / {formatNumber(detail.previousGradePoints)} GP</strong></div><div style={styles.summaryBox}><span>Semester Total</span><strong>{formatNumber(detail.totalCreditHours)} credits / {formatNumber(detail.totalGradePoints)} GP</strong></div><div style={styles.summaryBox}><span>Semester GPA</span><strong style={styles.gpa}>{formatNumber(detail.semesterGpa)}</strong></div><div style={styles.summaryBox}><span>Cumulative</span><strong>{formatNumber(detail.cumulativeCreditHours)} credits / {formatNumber(detail.cumulativeGpa)} GPA</strong></div></div>
        <p style={styles.source}>Credit-hour source: {detail.generalCreditHoursSource ? `Department dashboard general credit hours (${formatNumber(detail.generalCreditHoursSource)})` : "sum of registered course credit hours (no course-slip batch found)"}.</p>
        <label style={styles.label}>Remarks<textarea style={{ ...styles.input, minHeight: 70 }} value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Optional remark, distinction, warning, or academic status" /></label>
        <div style={styles.actions}><button style={styles.primaryButton} disabled={saving || detail.gradedCourseCount === 0} onClick={handleSave}>{saving ? "Saving..." : detail.record ? "Update GPA Record" : "Save GPA Record"}</button><span style={styles.muted}>{detail.gradedCourseCount}/{detail.totalCourseCount} courses have grade points.</span></div>
      </section>}

      {history && <StudentGpaHistory history={history} />}

      <section style={styles.card}><div style={styles.sectionHeader}><h2 style={styles.sectionTitle}>Saved GPA records for {selectedTerm ? `${selectedTerm.academicYear} Semester ${selectedTerm.semester}` : "selected semester"}</h2><div style={styles.exportActions}><button style={styles.secondaryButton} disabled={!termId || exporting} onClick={() => handleExport("csv")}>{exporting === "csv" ? "Exporting..." : "Export Excel"}</button><button style={styles.secondaryButton} disabled={!termId || exporting} onClick={() => handleExport("pdf")}>{exporting === "pdf" ? "Exporting..." : "Export PDF"}</button></div></div><div style={styles.tableWrap}><table style={styles.table}><thead><tr><th style={styles.th}>Student</th><th style={styles.th}>Gender</th><th style={styles.th}>Semester GPA</th><th style={styles.th}>Cumulative GPA</th><th style={styles.th}>Credits</th></tr></thead><tbody>{recordPagination.visibleItems.map((record) => <tr key={record.id}><td style={styles.td}>{record.student?.studentId} — {record.student?.firstName} {record.student?.lastName}</td><td style={styles.td}>{record.student?.gender || "—"}</td><td style={styles.td}><strong>{formatNumber(record.semesterGpa)}</strong></td><td style={styles.td}>{formatNumber(record.cumulativeGpa)}</td><td style={styles.td}>{formatNumber(record.totalCreditHours)}</td></tr>)}{records.length === 0 && <tr><td colSpan="5" style={styles.empty}>No GPA records saved for this semester.</td></tr>}</tbody></table></div><Pagination {...recordPagination} /></section>
    </main>
  );
}

function StudentGpaHistory({ history }) {
  const fullName = [history.student?.firstName, history.student?.middleName, history.student?.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <section style={historyStyles.panel}>
      <div style={historyStyles.header}>
        <div>
          <p style={historyStyles.eyebrow}>ACADEMIC HISTORY</p>
          <h2 style={historyStyles.title}>{fullName}</h2>
          <p style={historyStyles.muted}>
            {history.student?.studentId} · {history.student?.program?.name || "Program not assigned"}
          </p>
        </div>
        <div style={historyStyles.cgpaBlock}>
          <span>Overall CGPA</span>
          <strong>{history.cumulativeGpa === null ? "—" : formatNumber(history.cumulativeGpa)}</strong>
        </div>
      </div>

      <div style={historyStyles.metrics}>
        <div style={historyStyles.metric}><span>Approved credits in identified semesters</span><strong>{formatNumber(history.totalApprovedCreditHours)}</strong></div>
        <div style={historyStyles.metric}><span>Quality points in identified semesters</span><strong>{formatNumber(history.totalApprovedGradePoints)}</strong></div>
        <div style={historyStyles.metric}><span>Semesters with courses</span><strong>{history.terms.length}</strong></div>
        <div style={historyStyles.metric}><span>Courses awaiting approved grades</span><strong>{history.pendingGradeCount}</strong></div>
      </div>

      <p style={historyStyles.policy}>{history.gradePolicy}</p>
      {history.hasUnassignedApprovedGrades && (
        <div style={historyStyles.warning}>
          Running CGPA and overall CGPA are withheld because {formatNumber(history.unassignedApprovedCreditHours)} approved credit hours have no identifiable academic term. The GPA for each identifiable semester remains available. Resolve the course-section or course-slip assignment to complete the academic timeline.
        </div>
      )}
      {history.terms.length === 0 && (
        <div style={historyStyles.empty}>No course records with a recognized academic term were found for this student.</div>
      )}

      {history.terms.map((term) => (
        <article key={term.academicTerm.id} style={historyStyles.term}>
          <div style={historyStyles.termHeader}>
            <div>
              <h3 style={historyStyles.termTitle}>{term.academicTerm.academicYear} · Semester {term.academicTerm.semester}</h3>
              <span style={historyStyles.muted}>{term.totalCourseCount} course{term.totalCourseCount === 1 ? "" : "s"} · {term.approvedCourseCount} approved</span>
            </div>
            <div style={historyStyles.termStats}>
              <div style={historyStyles.termStat}><span>Semester GPA</span><strong>{term.semesterGpa === null ? "—" : formatNumber(term.semesterGpa)}</strong></div>
              <div style={historyStyles.termStat}><span>Cumulative GPA</span><strong>{term.cumulativeGpa === null ? "—" : formatNumber(term.cumulativeGpa)}</strong></div>
              <div style={historyStyles.termStat}><span>Approved credits</span><strong>{formatNumber(term.approvedCreditHours)}</strong></div>
            </div>
          </div>
          <div style={historyStyles.tableWrap}>
            <table style={historyStyles.table}>
              <thead><tr>{["Course", "Course Code", "Year", "Credits", "Score", "Letter", "Grade Point", "Grade Status", "GPA Counted"].map((heading) => <th key={heading} style={historyStyles.th}>{heading}</th>)}</tr></thead>
              <tbody>
                {term.courses.map((course) => (
                  <tr key={course.enrollmentId}>
                    <td style={historyStyles.td}>{course.courseName}</td>
                    <td style={historyStyles.td}>{course.courseCode || "—"}</td>
                    <td style={historyStyles.td}>{course.yearLevel ? `Year ${course.yearLevel}` : "—"}</td>
                    <td style={historyStyles.td}>{formatNumber(course.creditHours)}</td>
                    <td style={historyStyles.td}>{course.numberGrade === null ? "—" : formatNumber(course.numberGrade)}</td>
                    <td style={historyStyles.td}><strong>{course.letterGrade || "—"}</strong></td>
                    <td style={historyStyles.td}>{course.gradePoints === null ? "—" : formatNumber(course.gradePoints)}</td>
                    <td style={historyStyles.td}>{course.gradeStatus || "Not graded"}</td>
                    <td style={historyStyles.td}>{course.countedInGpa ? "Yes" : "No"}</td>
                  </tr>
                ))}
                {term.courses.length === 0 && <tr><td colSpan="9" style={historyStyles.empty}>No courses listed for this semester.</td></tr>}
              </tbody>
            </table>
          </div>
        </article>
      ))}

      {history.unassignedCourses?.length > 0 && (
        <section style={historyStyles.unassigned}>
          <h3 style={historyStyles.termTitle}>Courses with unidentified academic term</h3>
          <p style={historyStyles.muted}>These enrollment records cannot be placed in the semester timeline until their course section or course-slip term is corrected.</p>
          <div style={historyStyles.tableWrap}>
            <table style={historyStyles.table}>
              <thead><tr>{["Course", "Code", "Semester", "Year", "Score", "Letter", "Status"].map((heading) => <th key={heading} style={historyStyles.th}>{heading}</th>)}</tr></thead>
              <tbody>{history.unassignedCourses.map((course) => <tr key={course.enrollmentId}><td style={historyStyles.td}>{course.courseName}</td><td style={historyStyles.td}>{course.courseCode || "—"}</td><td style={historyStyles.td}>{course.semester || "—"}</td><td style={historyStyles.td}>{course.yearLevel ? `Year ${course.yearLevel}` : "—"}</td><td style={historyStyles.td}>{course.numberGrade === null ? "—" : formatNumber(course.numberGrade)}</td><td style={historyStyles.td}>{course.letterGrade || "—"}</td><td style={historyStyles.td}>{course.gradeStatus || "Not graded"}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </section>
  );
}

const historyStyles = {
  panel: { background: "#fff", border: "1px solid #dbe4f0", borderRadius: 16, padding: 22, marginBottom: 20, boxShadow: "0 8px 26px rgba(15, 23, 42, .06)" },
  header: { display: "flex", justifyContent: "space-between", gap: 20, alignItems: "center", flexWrap: "wrap", borderBottom: "1px solid #e2e8f0", paddingBottom: 16 },
  eyebrow: { margin: 0, color: "#64748b", fontSize: 11, fontWeight: 800, letterSpacing: 1.4 },
  title: { margin: "5px 0", fontSize: 23, color: "#172554" },
  muted: { color: "#64748b", fontSize: 12 },
  cgpaBlock: { display: "flex", flexDirection: "column", gap: 4, minWidth: 140, padding: "12px 17px", borderRadius: 12, background: "#eff6ff", color: "#1e40af", textAlign: "center" },
  metrics: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, margin: "16px 0" },
  metric: { display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 10, background: "#f8fafc", border: "1px solid #e2e8f0", color: "#64748b", fontSize: 11 },
  policy: { padding: 11, margin: "10px 0 18px", borderRadius: 9, background: "#f1f5f9", color: "#475569", fontSize: 12 },
  term: { marginTop: 16, border: "1px solid #dbe4f0", borderRadius: 13, overflow: "hidden" },
  termHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, padding: 14, background: "#f8fbff", borderBottom: "1px solid #dbe4f0" },
  termTitle: { margin: "0 0 4px", fontSize: 16, color: "#1e293b" },
  termStats: { display: "flex", gap: 18, flexWrap: "wrap" },
  termStat: { display: "flex", flexDirection: "column" },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", minWidth: 880, borderCollapse: "collapse" },
  th: { padding: "9px 10px", textAlign: "left", background: "#eef4ff", color: "#1e3a8a", fontSize: 11, borderBottom: "1px solid #dbe4f0" },
  td: { padding: "9px 10px", textAlign: "left", color: "#334155", fontSize: 12, borderBottom: "1px solid #eef2f7" },
  empty: { padding: 20, textAlign: "center", color: "#64748b" },
  unassigned: { marginTop: 20, padding: 15, border: "1px solid #fcd34d", background: "#fffbeb", borderRadius: 12 },
  warning: { padding: 12, marginBottom: 14, border: "1px solid #fbbf24", borderRadius: 9, background: "#fffbeb", color: "#92400e", fontSize: 12, lineHeight: 1.5 },
};

const styles = {
  page: { maxWidth: 1280, margin: "0 auto", padding: "28px 24px 60px", color: "#172554" },
  heading: { display: "flex", justifyContent: "space-between", gap: 20, alignItems: "flex-start", marginBottom: 22 },
  eyebrow: { margin: 0, color: "#64748b", fontSize: 12, letterSpacing: 1.3, fontWeight: 700 },
  title: { margin: "6px 0 4px", fontSize: 32 },
  subtitle: { margin: 0, color: "#64748b" },
  badge: { background: "#dbeafe", color: "#1d4ed8", padding: "9px 13px", borderRadius: 999, fontWeight: 700, fontSize: 13 },
  card: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: 20, marginBottom: 20, boxShadow: "0 3px 12px rgba(15,23,42,.04)" },
  filters: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 },
  label: { display: "flex", flexDirection: "column", gap: 7, fontWeight: 700, fontSize: 13, color: "#334155" },
  input: { width: "100%", boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 8, padding: "10px 11px", font: "inherit", background: "#fff", color: "#172554" },
  report: { background: "#fff", border: "1px solid #cbd5e1", borderRadius: 14, padding: 24, marginBottom: 20 },
  reportHeader: { display: "flex", justifyContent: "space-between", gap: 18, borderBottom: "2px dotted #94a3b8", paddingBottom: 15, marginBottom: 16 },
  reportTitle: { margin: 0, fontSize: 25 },
  studentMeta: { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, color: "#475569" },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: 680 },
  th: { background: "#eff6ff", color: "#1e3a8a", textAlign: "left", padding: 11, border: "1px solid #bfdbfe", fontSize: 12 },
  td: { padding: 11, border: "1px solid #e2e8f0", color: "#334155", fontSize: 13 },
  empty: { padding: 22, textAlign: "center", color: "#64748b" },
  summaryGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, margin: "18px 0 12px" },
  summaryBox: { background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 9, padding: 13, display: "flex", flexDirection: "column", gap: 7, color: "#64748b", fontSize: 12 },
  gpa: { fontSize: 24, color: "#1d4ed8" },
  source: { color: "#64748b", fontSize: 12, margin: "8px 0 18px" },
  actions: { display: "flex", alignItems: "center", gap: 15, marginTop: 16 },
  primaryButton: { border: 0, background: "#1d4ed8", color: "#fff", padding: "11px 17px", borderRadius: 8, fontWeight: 700, cursor: "pointer" },
  sectionTitle: { margin: "0 0 14px", fontSize: 19 },
  sectionHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, flexWrap: "wrap" },
  exportActions: { display: "flex", gap: 8 },
  secondaryButton: { border: "1px solid #93c5fd", background: "#eff6ff", color: "#1d4ed8", padding: "9px 13px", borderRadius: 8, fontWeight: 700, cursor: "pointer" },
  muted: { color: "#64748b", fontSize: 13 },
  error: { background: "#fef2f2", color: "#b91c1c", border: "1px solid #fecaca", padding: 12, borderRadius: 9, marginBottom: 15 },
  success: { background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0", padding: 12, borderRadius: 9, marginBottom: 15 },
};

export default GpaRecords;
