
import { useEffect, useState } from "react";

const API =
  "http://localhost:5000/api";

const grades = [
  "A",
  "B+",
  "B",
  "C+",
  "C",
  "D",
  "F",
];

const assessmentComponents = [
  { key: "midExam", weight: "midExamWeight", label: "Mid Exam" },
  { key: "quiz", weight: "quizWeight", label: "Quiz" },
  { key: "finalExam", weight: "finalExamWeight", label: "Final Exam" },
  { key: "labExam", weight: "labExamWeight", label: "Lab Exam" },
  { key: "assignment", weight: "assignmentWeight", label: "Assignment" },
];

function getToken() {
  return localStorage.getItem(
    "sims_token"
  );
}

function errorText(value, fallback) {
  const raw = value instanceof Error ? value.message : value;
  if (typeof raw === "string" && raw.trim()) return raw;

  if (raw && typeof raw === "object") {
    for (const key of ["message", "error", "detail", "details"]) {
      const candidate = raw[key];
      if (typeof candidate === "string" && candidate.trim()) return candidate;
      if (candidate && typeof candidate === "object") {
        for (const nestedKey of ["message", "error", "detail"]) {
          if (typeof candidate[nestedKey] === "string" && candidate[nestedKey].trim()) {
            return candidate[nestedKey];
          }
        }
      }
    }

    try {
      return JSON.stringify(raw);
    } catch {
      // Fall through to the generic message for non-serializable errors.
    }
  }

  return fallback;
}

async function apiRequest(
  endpoint,
  options = {}
) {
  const token =
    getToken();

  const response =
    await fetch(
      `${API}${endpoint}`,
      {
        ...options,

        headers: {
          "Content-Type":
            "application/json",

          ...(token
            ? {
                Authorization:
                  `Bearer ${token}`,
              }
            : {}),
        },
      }
    );

  const data =
    await response.json()
      .catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      errorText(data, `Request failed with status ${response.status}.`)
    );
  }

  return data;
}

function GradeGovernance() {
  const user = JSON.parse(
    localStorage.getItem(
      "sims_user"
    ) || "null"
  );

  const role =
    user?.role || "";

  const [sections, setSections] =
    useState([]);

  const [
    selectedSection,
    setSelectedSection,
  ] = useState(null);

  const [
    requests,
    setRequests,
  ] = useState([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState("");

  const [
    message,
    setMessage,
  ] = useState("");

  const [
    gradeForm,
    setGradeForm,
  ] = useState({
    enrollmentId: "",
    letterGrade: "A",
  });

  const [
    changeForm,
    setChangeForm,
  ] = useState({
    gradeId: "",
    requestedLetterGrade:
      "A",

    reason: "",
  });

  const [
    reviewNotes,
    setReviewNotes,
  ] = useState({});

  const canViewRequests = ["DEPARTMENT_HEAD", "ADMIN", "REGISTRAR"].includes(role);
  const canReviewRequests = ["DEPARTMENT_HEAD", "ADMIN"].includes(role);

  useEffect(() => {
    if (role === "LECTURE") {
      loadRoster();
    }

    if (canViewRequests) {
      loadRequests();
    }
    if (role !== "LECTURE") {
      setLoading(false);
    }
  }, [role]);

  async function loadRoster() {
    try {
      setLoading(true);
      setError("");

      const data =
        await apiRequest(
          "/grade-governance/roster"
        );

      setSections(
        data.sections || []
      );

      if (
        data.sections?.length
      ) {
        setSelectedSection(
          data.sections[0]
        );
      }
    } catch (err) {
      setError(
        err.message
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadRequests() {
    try {
      setError("");

      const data =
        await apiRequest(
          "/grade-governance/change-requests?status=PENDING"
        );

      setRequests(
        data.requests || []
      );
    } catch (err) {
      setError(
        err.message
      );
    }
  }

  async function submitGrade(
    event
  ) {
    event.preventDefault();

    try {
      setError("");
      setMessage("");

      if (
        !gradeForm.enrollmentId
      ) {
        throw new Error(
          "Select a student first."
        );
      }

      await apiRequest(
        "/grade-governance/grades",
        {
          method: "POST",

          body: JSON.stringify({
            enrollmentId:
              Number(
                gradeForm.enrollmentId
              ),

            letterGrade:
              gradeForm.letterGrade,
          }),
        }
      );

      setMessage(
        "Grade entered and locked successfully."
      );

      setGradeForm({
        enrollmentId: "",
        letterGrade: "A",
      });

      await loadRoster();
    } catch (err) {
      setError(
        err.message
      );
    }
  }

  async function submitChangeRequest(
    event
  ) {
    event.preventDefault();

    try {
      setError("");
      setMessage("");

      if (
        !changeForm.gradeId
      ) {
        throw new Error(
          "Select a grade."
        );
      }

      if (
        changeForm.reason.trim()
          .length < 5
      ) {
        throw new Error(
          "Enter a detailed reason."
        );
      }

      await apiRequest(
        `/grade-governance/grades/${changeForm.gradeId}/change-requests`,
        {
          method: "POST",

          body: JSON.stringify({
            requestedLetterGrade:
              changeForm.requestedLetterGrade,

            reason:
              changeForm.reason,
          }),
        }
      );

      setMessage(
        "Grade change request submitted."
      );

      setChangeForm({
        gradeId: "",
        requestedLetterGrade:
          "A",

        reason: "",
      });

      await loadRoster();
    } catch (err) {
      setError(
        err.message
      );
    }
  }

  async function approveRequest(
    id
  ) {
    try {
      const note =
        reviewNotes[id] || "";

      await apiRequest(
        `/grade-governance/change-requests/${id}/approve`,
        {
          method: "PATCH",

          body: JSON.stringify({
            reviewerNote:
              note,
          }),
        }
      );

      setMessage(
        "Grade change approved."
      );

      await loadRequests();
    } catch (err) {
      setError(
        err.message
      );
    }
  }

  async function rejectRequest(
    id
  ) {
    try {
      const note =
        reviewNotes[id] || "";

      await apiRequest(
        `/grade-governance/change-requests/${id}/reject`,
        {
          method: "PATCH",

          body: JSON.stringify({
            reviewerNote:
              note ||
              "Request rejected by reviewer.",
          }),
        }
      );

      setMessage(
        "Grade change rejected."
      );

      await loadRequests();
    } catch (err) {
      setError(
        err.message
      );
    }
  }

  function studentName(
    student
  ) {
    if (!student) {
      return "Unknown student";
    }

    return (
      `${student.firstName || ""} ${
        student.lastName || ""
      }`.trim() ||
      student.studentId
    );
  }

  const gradedStudents = (selectedSection?.students || []).filter(
    (row) => Boolean(row.grade?.letterGrade)
  );
  const visibleAssessmentComponents = assessmentComponents.filter(
    ({ weight }) => Number(selectedSection?.course?.assessmentMethod?.[weight]) > 0
  );

  if (loading) {
    return (
      <div
        style={{
          padding: "30px",
        }}
      >
        Loading grade governance...
      </div>
    );
  }

  return (
    <div
      style={{
        padding: "30px",

        maxWidth: "1400px",

        margin: "0 auto",
      }}
    >
      <div
        style={{
          marginBottom: "25px",
        }}
      >
        <h1>
          Grade Governance
        </h1>

        <p
          style={{
            color: "#666",
          }}
        >
          Controlled grade entry,
          locked academic records,
          and Department Head
          approval for grade changes.
        </p>
      </div>

      {error && (
        <div
          style={{
            padding: "12px",

            marginBottom: "15px",

            background: "#fee2e2",

            color: "#991b1b",

            borderRadius: "8px",
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          style={{
            padding: "12px",

            marginBottom: "15px",

            background: "#dcfce7",

            color: "#166534",

            borderRadius: "8px",
          }}
        >
          {message}
        </div>
      )}

      {role === "LECTURE" && (
        <>
          <style>{`
            .governance-layout { display:grid; grid-template-columns:minmax(220px,270px) minmax(0,1fr); gap:24px; align-items:start; }
            .governance-panel { background:#fff; border:1px solid #e2e8f0; border-radius:16px; box-shadow:0 8px 24px rgba(15,23,42,.06); }
            .governance-section-list { padding:18px; }
            .governance-section-list h3 { margin:0 0 14px; color:#0f172a; font-size:15px; }
            .governance-section-option { border-radius:11px !important; transition:all .18s ease; color:#1e293b; }
            .governance-section-option:hover { transform:translateY(-1px); box-shadow:0 6px 15px rgba(37,99,235,.12); }
            .governance-course-summary { padding:20px 22px; margin-bottom:18px; background:linear-gradient(135deg,#fff 0%,#f8fbff 100%); }
            .governance-course-summary h2 { margin:0 0 8px; color:#0f172a; font-size:20px; }
            .governance-course-summary p { margin:0; color:#64748b; font-size:13px; }
            .governance-table-shell { overflow:auto; border-radius:16px; }
            .governance-grade-table { width:100%; border-collapse:separate !important; border-spacing:0; }
            .governance-grade-table th { background:#f1f5f9; color:#475569; font-size:11px; text-transform:uppercase; letter-spacing:.045em; border-bottom:1px solid #e2e8f0; }
            .governance-grade-table td { border-bottom:1px solid #eef2f7; color:#334155; font-size:13px; }
            .governance-grade-table tbody tr:last-child td { border-bottom:0; }
            .governance-grade-table tbody tr:hover { background:#f8fbff; }
            .governance-grade-pill { display:inline-flex; min-width:38px; justify-content:center; padding:5px 9px; border-radius:999px; background:#eaf1ff; color:#1d4ed8; font-weight:800; }
            .governance-action { border:0; border-radius:9px; padding:9px 12px; background:#1d4ed8; color:#fff; font-weight:700; cursor:pointer; white-space:nowrap; }
            .governance-action:hover { background:#1e40af; }
            @media(max-width:850px) { .governance-layout { grid-template-columns:1fr; } .governance-section-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:8px; } .governance-section-list h3 { grid-column:1/-1; } }
          `}</style>
          <div
            className="governance-layout"
          >
            <div
              className="governance-panel governance-section-list"
              style={{
                border: "1px solid #ddd",

                borderRadius: "10px",

                padding: "18px",

                background:
                  "#ffffff",
              }}
            >
              <h3>
                Assigned Sections
              </h3>

              {sections.length ===
              0 ? (
                <p>
                  No assigned course
                  sections found.
                </p>
              ) : (
                sections.map(
                  (item) => (
                    <button
                      className="governance-section-option"
                      key={
                        item.section.id
                      }
                      onClick={() =>
                        setSelectedSection(
                          item
                        )
                      }
                      style={{
                        width:
                          "100%",

                        textAlign:
                          "left",

                        padding:
                          "12px",

                        marginBottom:
                          "8px",

                        borderRadius:
                          "8px",

                        border:
                          selectedSection?.section
                            ?.id ===
                          item.section
                            .id
                            ? "2px solid #2563eb"
                            : "1px solid #ddd",

                        background:
                          selectedSection?.section
                            ?.id ===
                          item.section
                            .id
                            ? "#eff6ff"
                            : "#fff",

                        cursor:
                          "pointer",
                      }}
                    >
                      <strong>
                        {
                          item
                            .course
                            ?.courseCode
                        }
                      </strong>

                      <br />

                      Section{" "}
                      {
                        item
                          .section
                          .sectionCode
                      }
                    </button>
                  )
                )
              )}
            </div>

            <div>
              {selectedSection ? (
                <>
                  <div className="governance-panel governance-course-summary">
                    <h2>
                      {
                        selectedSection
                          .course
                          ?.courseCode
                      }{" "}
                      -{" "}
                      {
                        selectedSection
                          .course
                          ?.courseName
                      }
                    </h2>

                    <p>
                      Section{" "}
                      {
                        selectedSection
                          .section
                          .sectionCode
                      }{" "}
                      ·{" "}
                      {
                        selectedSection
                          .section
                          .room
                      }
                    </p>
                    <p style={{ marginBottom: 0, color: "#64748b" }}>
                      Student assessment marks and calculated final results
                    </p>
                  </div>

                  <div className="governance-panel governance-table-shell">
                    <table
                      className="governance-grade-table"
                      style={{
                        width:
                          "100%",

                        borderCollapse:
                          "collapse",

                        minWidth: `${760 + visibleAssessmentComponents.length * 105}px`,
                      }}
                    >
                      <thead>
                        <tr>
                          <th
                            style={{
                              padding:
                                "12px",

                              textAlign:
                                "left",
                            }}
                          >
                            Student
                          </th>

                          <th
                            style={{
                              padding:
                                "12px",

                              textAlign:
                                "left",
                            }}
                          >
                            Student ID
                          </th>

                          <th
                            style={{
                              padding:
                                "12px",

                              textAlign:
                                "left",
                            }}
                          >
                            Grade
                          </th>

                          {visibleAssessmentComponents.map(({ key, weight, label }) => (
                            <th key={key} style={{ padding: "14px 10px", textAlign: "center", whiteSpace: "nowrap" }}>
                              {label} ({selectedSection.course.assessmentMethod[weight]})
                            </th>
                          ))}

                          <th style={{ padding: "12px", textAlign: "center", whiteSpace: "nowrap" }}>
                            Total / Points
                          </th>

                          <th
                            style={{
                              padding:
                                "12px",

                              textAlign:
                                "left",
                            }}
                          >
                            State
                          </th>

                          <th
                            style={{
                              padding:
                                "12px",

                              textAlign:
                                "left",
                            }}
                          >
                            Action
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {gradedStudents.length === 0 ? (
                          <tr>
                            <td colSpan={6 + visibleAssessmentComponents.length} style={{ padding: "32px", textAlign: "center", color: "#64748b" }}>
                              No graded students in this course yet.
                            </td>
                          </tr>
                        ) : gradedStudents.map(
                          (row) => (
                            <tr
                              key={
                                row.enrollmentId
                              }
                            >
                              <td
                                style={{
                                  padding:
                                    "12px",
                                }}
                              >
                                {studentName(
                                  row.student
                                )}
                              </td>

                              <td
                                style={{
                                  padding:
                                    "12px",
                                }}
                              >
                                {
                                  row
                                    .student
                                    ?.studentId
                                }
                              </td>

                              <td
                                style={{
                                  padding:
                                    "12px",
                                }}
                              >
                                <span className="governance-grade-pill">{row.grade.letterGrade}</span>
                              </td>

                              {visibleAssessmentComponents.map(({ key }) => (
                                <td key={key} style={{ padding: "14px 10px", textAlign: "center", fontWeight: 700, color: "#1e293b" }}>
                                  {row.grade[key] ?? "—"}
                                </td>
                              ))}

                              <td style={{ padding: "12px", textAlign: "center", whiteSpace: "nowrap" }}>
                                <strong>{row.grade.totalScore ?? "—"}%</strong>
                                <div style={{ fontSize: "11px", color: "#64748b" }}>{row.grade.gradePoints ?? "—"} points</div>
                              </td>

                              <td
                                style={{
                                  padding:
                                    "12px",
                                }}
                              >
                                {row.grade.isLocked ? "Locked" : "Unlocked"}
                              </td>

                              <td
                                style={{
                                  padding:
                                    "12px",
                                }}
                              >
                                <button
                                  className="governance-action"
                                  onClick={() =>
                                    setChangeForm({
                                      gradeId: row.grade.id,
                                      requestedLetterGrade: row.grade.letterGrade,
                                      reason: "",
                                    })
                                  }
                                >
                                  Request Change
                                </button>
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p>
                  Select a course
                  section.
                </p>
              )}
            </div>
          </div>

          {gradeForm.enrollmentId && (
            <form
              onSubmit={
                submitGrade
              }
              style={{
                marginTop: "20px",

                padding: "20px",

                border:
                  "1px solid #ddd",

                borderRadius: "10px",
              }}
            >
              <h3>
                Enter Grade
              </h3>

              <select
                value={
                  gradeForm.letterGrade
                }
                onChange={(e) =>
                  setGradeForm({
                    ...gradeForm,

                    letterGrade:
                      e.target.value,
                  })
                }
              >
                {grades.map(
                  (grade) => (
                    <option
                      key={grade}
                      value={grade}
                    >
                      {grade}
                    </option>
                  )
                )}
              </select>

              <button
                type="submit"
                style={{
                  marginLeft:
                    "10px",
                }}
              >
                Submit & Lock
              </button>

              <button
                type="button"
                onClick={() =>
                  setGradeForm({
                    enrollmentId:
                      "",
                    letterGrade:
                      "A",
                  })
                }
                style={{
                  marginLeft:
                    "10px",
                }}
              >
                Cancel
              </button>
            </form>
          )}

          {changeForm.gradeId && (
            <form
              onSubmit={
                submitChangeRequest
              }
              style={{
                marginTop: "20px",

                padding: "20px",

                border:
                  "1px solid #ddd",

                borderRadius: "10px",
              }}
            >
              <h3>
                Grade Change Request
              </h3>

              <select
                value={
                  changeForm.requestedLetterGrade
                }
                onChange={(e) =>
                  setChangeForm({
                    ...changeForm,

                    requestedLetterGrade:
                      e.target.value,
                  })
                }
              >
                {grades.map(
                  (grade) => (
                    <option
                      key={grade}
                      value={grade}
                    >
                      {grade}
                    </option>
                  )
                )}
              </select>

              <textarea
                placeholder="Explain why the grade needs to be changed."
                value={
                  changeForm.reason
                }
                onChange={(e) =>
                  setChangeForm({
                    ...changeForm,

                    reason:
                      e.target.value,
                  })
                }
                style={{
                  width:
                    "100%",

                  marginTop:
                    "10px",

                  minHeight:
                    "100px",
                }}
              />

              <button
                type="submit"
                style={{
                  marginTop:
                    "10px",
                }}
              >
                Submit Request
              </button>
            </form>
          )}
        </>
      )}

      {canViewRequests && (
        <div>
          <h2>
            Pending Grade Change
            Requests
          </h2>

          {requests.length ===
          0 ? (
            <p>
              No pending grade
              change requests.
            </p>
          ) : (
            requests.map(
              (request) => {
                const student =
                  request.grade
                    ?.enrollment
                    ?.student;

                const course =
                  request.grade
                    ?.enrollment
                    ?.course;

                return (
                  <div
                    key={
                      request.id
                    }
                    style={{
                      border:
                        "1px solid #ddd",

                      borderRadius:
                        "10px",

                      padding:
                        "20px",

                      marginBottom:
                        "15px",
                    }}
                  >
                    <h3>
                      {
                        course
                          ?.courseCode
                      }{" "}
                      ·{" "}
                      {studentName(
                        student
                      )}
                    </h3>

                    <p>
                      Student ID:{" "}
                      {
                        student
                          ?.studentId
                      }
                    </p>

                    <p>
                      Current Grade:{" "}
                      <strong>
                        {
                          request
                            .originalLetterGrade
                        }
                      </strong>
                    </p>

                    <p>
                      Requested Grade:{" "}
                      <strong>
                        {
                          request
                            .requestedLetterGrade
                        }
                      </strong>
                    </p>

                    <p>
                      Reason:{" "}
                      {
                        request.reason
                      }
                    </p>

                    {canReviewRequests && (
                      <>
                    <textarea
                      placeholder="Reviewer note"
                      value={
                        reviewNotes[
                          request.id
                        ] || ""
                      }
                      onChange={(e) =>
                        setReviewNotes({
                          ...reviewNotes,

                          [request.id]:
                            e.target
                              .value,
                        })
                      }
                      style={{
                        width:
                          "100%",

                        minHeight:
                          "70px",
                      }}
                    />

                    <div
                      style={{
                        marginTop:
                          "10px",
                      }}
                    >
                      <button
                        onClick={() =>
                          approveRequest(
                            request.id
                          )
                        }
                      >
                        Approve
                      </button>

                      <button
                        onClick={() =>
                          rejectRequest(
                            request.id
                          )
                        }
                        style={{
                          marginLeft:
                            "10px",
                        }}
                      >
                        Reject
                      </button>
                    </div>
                      </>
                    )}
                    {!canReviewRequests && (
                      <p style={{ color: "#64748b", fontSize: "13px" }}>
                        Read-only view. Only Admins and Department Heads can approve or reject requests.
                      </p>
                    )}
                  </div>
                );
              }
            )
          )}
        </div>
      )}
    </div>
  );
}

export default GradeGovernance;
