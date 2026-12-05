import { useEffect, useState } from "react";
import { getSubmittedCourseGrades, reviewCourseSubmission } from "../services/api";

function personName(person) {
  if (!person) return "—";
  const name = [person.firstName, person.middleName, person.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || person.name || person.email || "—";
}

function uniquePeople(people) {
  const names = people.map(personName).filter((name) => name !== "—");
  return [...new Set(names)].join(", ") || "—";
}

function DepartmentGradeReview() {
  const [currentUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("sims_user") || "null"); } catch { return null; }
  });
  const canReview = ["ADMIN", "REGISTRAR", "DEPARTMENT_HEAD"].includes(currentUser?.role);
  const [groups, setGroups] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewComment, setReviewComment] = useState("");

  async function loadGrades() {
    try {
      setLoading(true);
      setError("");
      const data = await getSubmittedCourseGrades();
      const nextGroups = data.groups || [];
      setGroups(nextGroups);
      setSelectedCourseId((current) => nextGroups.some((group) => String(group.course.id) === String(current))
        ? current
        : String(nextGroups[0]?.course.id || ""));
    } catch (err) {
      setError(err.message || "Failed to load department grade submissions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadGrades(); }, []);

  const selectedGroup = groups.find((group) => String(group.course.id) === String(selectedCourseId)) || null;
  const components = selectedGroup ? [
    { key: "midExam", weight: "midExamWeight", label: "Mid Exam" },
    { key: "quiz", weight: "quizWeight", label: "Quiz" },
    { key: "finalExam", weight: "finalExamWeight", label: "Final Exam" },
    { key: "labExam", weight: "labExamWeight", label: "Lab Exam" },
    { key: "assignment", weight: "assignmentWeight", label: "Assignment" },
  ].filter(({ weight }) => Number(selectedGroup.course.assessmentMethod?.[weight]) > 0) : [];
  const totalSubmissions = groups.reduce((sum, group) => sum + group.grades.length, 0);

  async function handleReview(decision) {
    if (!selectedGroup || !canReview) return;
    if (decision === "RETURN" && !reviewComment.trim()) {
      setError("Add a clear comment before returning grades to the faculty.");
      return;
    }
    const action = decision === "APPROVE" ? "approve" : "return";
    if (!window.confirm(`${action === "approve" ? "Approve" : "Return"} all ${selectedGroup.grades.length} submitted grade(s) for ${selectedGroup.course.courseCode} only? No other course will be included.`)) return;
    try {
      setSaving(true);
      setError("");
      setNotice("");
      const result = await reviewCourseSubmission(selectedGroup.course.id, decision, reviewComment.trim());
      setNotice(result.message || "Course grade batch reviewed.");
      setReviewComment("");
      await loadGrades();
    } catch (err) {
      setError(err.message || "Failed to review the submitted grades.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="department-review-page">
      <style>{`
        .department-review-page { max-width:1500px; margin:0 auto; padding:24px; color:#172033; }
        .department-review-header { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:20px; }
        .department-review-header h1 { margin:0; font-size:28px; letter-spacing:-.5px; }
        .department-review-header p { margin:7px 0 0; color:#64748b; font-size:14px; }
        .department-review-refresh,.department-review-action { border:0; border-radius:10px; padding:10px 14px; background:#244cc5; color:#fff; font-weight:750; cursor:pointer; }
        .department-review-refresh:disabled,.department-review-action:disabled { opacity:.55; cursor:wait; }
        .department-review-notice,.department-review-error { padding:12px 14px; margin:0 0 15px; border-radius:10px; font-size:13px; }
        .department-review-notice { color:#17623d; background:#e8f7ef; }
        .department-review-error { color:#922d2a; background:#fff0ef; }
        .department-review-layout { display:grid; grid-template-columns:280px minmax(0,1fr); gap:18px; align-items:start; }
        .department-review-panel { min-width:0; overflow:hidden; background:#fff; border:1px solid #e1e7f0; border-radius:15px; box-shadow:0 7px 24px rgba(15,23,42,.05); }
        .department-review-course-list { padding:14px; }
        .department-review-course-list h2 { margin:0 0 4px; font-size:15px; }
        .department-review-course-list > p { margin:0 0 12px; color:#718096; font-size:12px; }
        .department-review-course-option { width:100%; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:11px; margin:0 0 8px; border:1px solid #e1e7f0; border-radius:10px; background:#fff; color:#28364c; text-align:left; cursor:pointer; }
        .department-review-course-option:hover { background:#f5f8ff; }
        .department-review-course-option.is-selected { border-color:#4c69d8; background:#edf2ff; box-shadow:inset 3px 0 #3156d3; }
        .department-review-course-option strong { display:block; font-size:13px; }
        .department-review-course-option small { display:block; margin-top:4px; color:#738096; font-size:11px; }
        .department-review-count { flex:none; min-width:25px; padding:4px 7px; border-radius:999px; color:#2148b7; background:#e4ebff; text-align:center; font-size:11px; font-weight:800; }
        .department-review-course-head { padding:18px 20px; border-bottom:1px solid #e9edf3; }
        .department-review-course-head h2 { margin:0; font-size:19px; }
        .department-review-course-head p { margin:6px 0 0; color:#67758b; font-size:12px; }
        .department-review-course-meta { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-top:16px; }
        .department-review-course-meta div { min-width:0; padding:10px 12px; border:1px solid #e2e8f0; border-radius:10px; background:#f8fafc; }
        .department-review-course-meta span { display:block; color:#718096; font-size:10px; font-weight:800; letter-spacing:.05em; text-transform:uppercase; }
        .department-review-course-meta strong { display:block; overflow:hidden; margin-top:4px; color:#26364f; font-size:12px; text-overflow:ellipsis; white-space:nowrap; }
        .department-review-scope-note { padding:9px 12px; margin:14px 18px 0; border-radius:9px; color:#465a7a; background:#f1f5fb; font-size:12px; }
        .department-review-table-wrap { overflow:auto; padding:14px 18px 8px; }
        .department-review-table { width:100%; min-width:920px; border-collapse:separate; border-spacing:0; }
        .department-review-table th { padding:12px 10px; border-bottom:1px solid #dfe6ef; color:#53627a; background:#f6f8fb; text-align:left; font-size:10px; text-transform:uppercase; letter-spacing:.04em; white-space:nowrap; }
        .department-review-table td { padding:12px 10px; border-bottom:1px solid #edf0f5; color:#29374d; font-size:12px; white-space:nowrap; }
        .department-review-table tbody tr:last-child td { border-bottom:0; }
        .department-review-grade { display:inline-flex; justify-content:center; min-width:36px; padding:5px 8px; border-radius:999px; color:#254bbd; background:#edf2ff; font-weight:800; }
        .department-review-actions { display:flex; align-items:center; justify-content:flex-end; gap:9px; flex-wrap:wrap; padding:14px 18px 18px; border-top:1px solid #edf0f5; }
        .department-review-comment { flex:1 1 100%; width:100%; box-sizing:border-box; min-height:75px; padding:10px 12px; border:1px solid #dce3ee; border-radius:10px; resize:vertical; font:inherit; font-size:13px; }
        .department-review-return { border:1px solid #d88b43; border-radius:10px; padding:10px 14px; color:#8a4715; background:#fff8ed; font-weight:750; cursor:pointer; }
        .department-review-empty { padding:44px 22px; color:#64748b; text-align:center; font-size:13px; }
        @media(max-width:900px) { .department-review-layout { grid-template-columns:1fr; } .department-review-course-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:8px; } .department-review-course-list h2,.department-review-course-list > p { grid-column:1/-1; } .department-review-course-option { margin:0; } }
        @media(max-width:600px) { .department-review-course-meta { grid-template-columns:1fr; } .department-review-page { padding:14px; } .department-review-header { flex-direction:column; } }
      `}</style>
      <div className="department-review-header">
        <div><h1>Department Grade Review</h1><p>Faculty submissions are grouped by course. Review one course batch at a time; courses are never combined.</p></div>
        <button type="button" className="department-review-refresh" onClick={loadGrades} disabled={loading}>Refresh</button>
      </div>
      {error && <div className="department-review-error" role="alert">{error}</div>}
      {notice && <div className="department-review-notice" role="status">{notice}</div>}
      {loading ? (
        <div className="department-review-panel department-review-empty">Loading submitted course grades…</div>
      ) : groups.length === 0 ? (
        <div className="department-review-panel department-review-empty"><strong>No pending course submissions</strong><p>When faculty explicitly submit completed grades, each course batch will appear here separately.</p></div>
      ) : (
        <div className="department-review-layout">
          <aside className="department-review-panel department-review-course-list">
            <h2>Submitted Courses</h2><p>{totalSubmissions} grade record(s) awaiting review</p>
            {groups.map((group) => (
              <button type="button" key={group.course.id} className={`department-review-course-option${String(group.course.id) === String(selectedCourseId) ? " is-selected" : ""}`} onClick={() => { setSelectedCourseId(String(group.course.id)); setReviewComment(""); setError(""); setNotice(""); }}>
                <span><strong>{group.course.courseCode}</strong><small>{group.course.courseName}</small></span><span className="department-review-count">{group.grades.length}</span>
              </button>
            ))}
          </aside>
          {selectedGroup && (
            <section className="department-review-panel">
              <div className="department-review-course-head"><h2>{selectedGroup.course.courseCode} — {selectedGroup.course.courseName}</h2><p>{selectedGroup.grades.length} submitted student grade(s) · {selectedGroup.course.creditHours ?? "—"} credit hours · one course batch</p><div className="department-review-course-meta"><div><span>Department</span><strong>{selectedGroup.course.department?.name || selectedGroup.course.department?.code || "—"}</strong></div><div><span>Entered By</span><strong title={uniquePeople(selectedGroup.grades.map((grade) => grade.faculty))}>{uniquePeople(selectedGroup.grades.map((grade) => grade.faculty))}</strong></div><div><span>Approved By</span><strong title={uniquePeople(selectedGroup.grades.map((grade) => grade.reviewer))}>{uniquePeople(selectedGroup.grades.map((grade) => grade.reviewer)) === "—" ? "Pending review" : uniquePeople(selectedGroup.grades.map((grade) => grade.reviewer))}</strong></div></div></div>
              <div className="department-review-scope-note">{canReview ? `This table contains only ${selectedGroup.course.courseCode}. The decision buttons below affect this course's ${selectedGroup.grades.length} pending grade(s) and no other course.` : `Read-only view of ${selectedGroup.course.courseCode}. Grade decisions can only be made by an active Admin, Registrar, or Department Head for the course's department.`}</div>
              <div className="department-review-table-wrap">
                <table className="department-review-table">
                  <thead><tr><th>Student</th><th>Student ID</th><th>Section</th><th>Entered By</th><th>Approved By</th><th>Grade</th>{components.map(({ key, weight, label }) => <th key={key}>{label} ({selectedGroup.course.assessmentMethod?.[weight]}%)</th>)}<th>Final score</th><th>Points</th><th>Submitted</th></tr></thead>
                  <tbody>{selectedGroup.grades.map((grade) => <tr key={grade.id}><td>{personName(grade.student)}</td><td>{grade.student?.studentId || "—"}</td><td>{grade.sectionCode || "Course-wide"}</td><td>{personName(grade.faculty)}</td><td>{personName(grade.reviewer)}</td><td><span className="department-review-grade">{grade.letterGrade || "—"}</span></td>{components.map(({ key }) => <td key={key}>{grade[key] ?? "—"}</td>)}<td>{grade.totalScore ?? "—"}%</td><td>{grade.gradePoints ?? "—"}</td><td>{grade.sentToDepartmentHeadAt ? new Date(grade.sentToDepartmentHeadAt).toLocaleDateString() : "—"}</td></tr>)}</tbody>
                </table>
              </div>
              {canReview ? (
                <div className="department-review-actions">
                  <textarea className="department-review-comment" maxLength={1000} value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} placeholder="Optional approval note; required when returning grades to faculty." />
                  <button type="button" className="department-review-return" onClick={() => handleReview("RETURN")} disabled={saving}>{saving ? "Saving…" : "Return this course batch"}</button>
                  <button type="button" className="department-review-action" onClick={() => handleReview("APPROVE")} disabled={saving}>{saving ? "Saving…" : `Approve ${selectedGroup.grades.length} grades`}</button>
                </div>
              ) : <div className="department-review-actions"><span>Read-only view. Only an active Admin, Registrar, or Department Head for the course's department can approve or return grades.</span></div>}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default DepartmentGradeReview;
