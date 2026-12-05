import { useEffect, useMemo, useState } from "react";
import {
  getMyTranscript,
  getStudentTranscript,
  getStudents,
  downloadMyTranscriptPdf,
  downloadStudentTranscriptPdf
} from "../services/api";

function Transcripts() {
  const currentUser = JSON.parse(
    localStorage.getItem("sims_user") || "null"
  );

  const role = currentUser?.role || "";

  const isStudent = role === "STUDENT";
  const canSelectStudent = ["ADMIN", "REGISTRAR"].includes(role);

  const [transcript, setTranscript] = useState(null);
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [studentLoading, setStudentLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    initializePage();
  }, []);

  async function initializePage() {
    try {
      setLoading(true);
      setError("");

      if (isStudent) {
        const data = await getMyTranscript();
        setTranscript(data);
        return;
      }

      if (canSelectStudent) {
        const data = await getStudents();

        const studentList = Array.isArray(data)
          ? data
          : data?.students || [];

        setStudents(studentList);

        if (studentList.length > 0) {
          setSelectedStudentId(String(studentList[0].id));
        }
      }
    } catch (err) {
      setError(err.message || "Failed to load transcript data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (
      !isStudent &&
      canSelectStudent &&
      selectedStudentId
    ) {
      loadStudentTranscript(selectedStudentId);
    }
  }, [selectedStudentId]);

  async function loadStudentTranscript(studentId) {
    try {
      setStudentLoading(true);
      setError("");
      setSuccess("");

      const data = await getStudentTranscript(studentId);
      setTranscript(data);
    } catch (err) {
      setTranscript(null);
      setError(err.message || "Failed to load student transcript.");
    } finally {
      setStudentLoading(false);
    }
  }

  async function handleDownload() {
    try {
      setDownloading(true);
      setError("");
      setSuccess("");

      if (isStudent) {
        await downloadMyTranscriptPdf();
        setSuccess("Transcript PDF generated successfully.");
        return;
      }

      const selectedStudent = students.find(
        (student) =>
          String(student.id) === String(selectedStudentId)
      );

      const studentName = selectedStudent
        ? `${selectedStudent.firstName || ""} ${
            selectedStudent.lastName || ""
          }`.trim()
        : "Student";

      await downloadStudentTranscriptPdf(
        selectedStudentId,
        studentName
      );

      setSuccess("Transcript PDF generated successfully.");
    } catch (err) {
      setError(err.message || "Failed to download transcript PDF.");
    } finally {
      setDownloading(false);
    }
  }

  const filteredStudents = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    if (!searchText) {
      return students;
    }

    return students.filter((student) => {
      const fullName =
        `${student.firstName || ""} ${
          student.lastName || ""
        }`.toLowerCase();

      const studentId =
        String(student.studentId || "").toLowerCase();

      const email =
        String(student.email || "").toLowerCase();

      return (
        fullName.includes(searchText) ||
        studentId.includes(searchText) ||
        email.includes(searchText)
      );
    });
  }, [students, search]);

  function getCourseGrade(course) {
    if (!course) return "—";

    if (typeof course.grade === "string") {
      return course.grade;
    }

    if (course.grade?.letterGrade) {
      return course.grade.letterGrade;
    }

    if (course.letterGrade) {
      return course.letterGrade;
    }

    return "—";
  }

  function getCourseGradePoints(course) {
    if (!course) return null;

    if (
      typeof course.gradePoints === "number" ||
      typeof course.gradePoints === "string"
    ) {
      return Number(course.gradePoints);
    }

    if (
      course.grade?.gradePoints !== undefined &&
      course.grade?.gradePoints !== null
    ) {
      return Number(course.grade.gradePoints);
    }

    return null;
  }

  function getCourseCredits(course) {
    return Number(
      course?.creditHours ??
        course?.credits ??
        course?.course?.creditHours ??
        0
    );
  }

  function getCourseCode(course) {
    return (
      course?.courseCode ||
      course?.course?.courseCode ||
      "—"
    );
  }

  function getCourseName(course) {
    return (
      course?.courseName ||
      course?.course?.courseName ||
      "Unknown Course"
    );
  }

  function getCourseStatus(course) {
    return course?.status || "—";
  }

  const summary = transcript?.summary || {};

  const semesterCount = Array.isArray(transcript?.semesters)
    ? transcript.semesters.length
    : 0;

  const selectedStudent = students.find(
    (student) =>
      String(student.id) === String(selectedStudentId)
  );
  const transcriptStudent = transcript?.student || {};
  const program = transcriptStudent.program || {};
  const department = program.department || {};
  const college = department.college || {};
  const programLabel = [program.code, program.name]
    .filter(Boolean)
    .join(" — ") || (transcriptStudent.programId ? `Program ID ${transcriptStudent.programId}` : "—");
  const transcriptDetails = [
    ["Student ID", transcriptStudent.studentId || "—"],
    ["Gender", transcriptStudent.gender || "—"],
    ["Date of Birth", transcriptStudent.dateOfBirth || "—"],
    ["Program", programLabel],
    ["Degree Level", program.degreeLevel || "—"],
    ["College", college.name || "—"],
    ["Department", department.name || "—"],
    ["Current Year Level", transcriptStudent.yearLevel ? `Year ${transcriptStudent.yearLevel}` : "—"],
    ["Student Status", transcriptStudent.status || "—"],
    ["Email", transcriptStudent.email || "—"],
  ];

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          Loading transcript information...
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Transcripts</h1>
          <p style={styles.subtitle}>
            Complete academic history across all recorded academic years and terms, through the latest approved grades.
          </p>
        </div>

        {transcript && (
          <button
            style={styles.primaryButton}
            onClick={handleDownload}
            disabled={downloading || studentLoading}
          >
            {downloading
              ? "Generating..."
              : "Download Transcript PDF"}
          </button>
        )}
      </div>

      {error && (
        <div style={styles.errorBox}>
          {error}
        </div>
      )}

      {success && (
        <div style={styles.successBox}>
          {success}
        </div>
      )}

      {!isStudent && canSelectStudent && (
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Select Student</h2>

          <input
            type="text"
            placeholder="Search by name, student ID, or email..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={styles.input}
          />

          <select
            value={selectedStudentId}
            onChange={(event) =>
              setSelectedStudentId(event.target.value)
            }
            style={styles.select}
          >
            <option value="">
              Select a student
            </option>

            {filteredStudents.map((student) => (
              <option
                key={student.id}
                value={student.id}
              >
                {student.studentId} — {student.firstName}{" "}
                {student.lastName}
              </option>
            ))}
          </select>

          {selectedStudent && (
            <div style={styles.selectedStudent}>
              Selected:{" "}
              <strong>
                {selectedStudent.firstName}{" "}
                {selectedStudent.lastName}
              </strong>{" "}
              ({selectedStudent.studentId})
            </div>
          )}
        </div>
      )}

      {studentLoading && (
        <div style={styles.loadingCard}>
          Loading selected student's transcript...
        </div>
      )}

      {!studentLoading && transcript && (
        <>
          <div style={styles.card}>
            <div style={styles.documentHeader}>
              <strong style={styles.universityName}>MEKDELA AMBA UNIVERSITY</strong>
              {college.name && <span>{college.name}</span>}
              {department.name && <span>{department.name}</span>}
              <strong style={styles.documentTitle}>STUDENT ACADEMIC TRANSCRIPT</strong>
              <span style={styles.copyLabel}>STUDENT COPY · UNOFFICIAL</span>
            </div>
            <div style={styles.documentDivider} />
            <div style={styles.profileHeader}>
              <div>
                <h2 style={styles.studentName}>
                  {transcriptStudent.firstName}{" "}
                  {transcriptStudent.middleName ? `${transcriptStudent.middleName} ` : ""}
                  {transcriptStudent.lastName}
                </h2>
              </div>

              <div style={styles.studentBadge}>
                {semesterCount} RECORDED SEMESTER{semesterCount === 1 ? "" : "S"}
              </div>
            </div>
            <div style={styles.transcriptDetailsGrid}>
              {transcriptDetails.map(([label, value]) => (
                <div key={label} style={styles.transcriptDetail}>
                  <span style={styles.transcriptDetailLabel}>{label}</span>
                  <strong style={styles.transcriptDetailValue}>{value}</strong>
                </div>
              ))}
            </div>
          </div>

          <div style={styles.statsGrid}>
            <div style={styles.statCard}>
              <span style={styles.statLabel}>
                Total Courses
              </span>

              <strong style={styles.statValue}>
                {summary.totalCourses ?? 0}
              </strong>
            </div>

            <div style={styles.statCard}>
              <span style={styles.statLabel}>
                Graded Credits
              </span>

              <strong style={styles.statValue}>
                {summary.totalGradedCredits ?? 0}
              </strong>
            </div>

            <div style={styles.statCard}>
              <span style={styles.statLabel}>
                Cumulative GPA
              </span>

              <strong style={styles.gpaValue}>
                {summary.cumulativeGPA == null ? "—" : Number(summary.cumulativeGPA).toFixed(2)}
              </strong>
            </div>

            <div style={styles.statCard}>
              <span style={styles.statLabel}>
                Semesters
              </span>

              <strong style={styles.statValue}>
                {semesterCount}
              </strong>
            </div>
          </div>

          <div style={styles.card}>
            <h2 style={styles.sectionTitle}>
              Semester Academic Record
            </h2>

            {semesterCount === 0 ? (
              <div style={styles.emptyState}>
                No semester records are available for this student.
              </div>
            ) : (
              transcript.semesters.map(
                (semester, semesterIndex) => {
                  const courses =
                    semester?.courses ||
                    semester?.enrollments ||
                    [];

                  return (
                    <div
                      key={`${semester?.year}-${semester?.semester}-${semesterIndex}`}
                      style={styles.semesterBlock}
                    >
                      <div style={styles.semesterHeader}>
                        <div>
                          <h3 style={styles.semesterTitle}>
                            Academic Year{" "}
                            {semester?.year || "—"}{" "}
                            • Semester{" "}
                            {semester?.semester || "—"}
                          </h3>

                          <div style={styles.courseCount}>
                            {courses.length} course
                            {courses.length === 1
                              ? ""
                              : "s"}
                          </div>
                        </div>

                        <div style={styles.semesterGpa}>
                          <span>
                            Semester GPA
                          </span>

                          <strong>
                            {Number(
                              semester?.semesterGPA ?? 0
                            ).toFixed(2)}
                          </strong>
                          <span style={styles.cumulativeGpaLabel}>
                            Cumulative GPA: {semester?.cumulativeGPA == null
                              ? "—"
                              : Number(semester.cumulativeGPA).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div style={styles.tableWrapper}>
                        <table style={styles.table}>
                          <thead>
                            <tr>
                              <th style={styles.th}>
                                Course Code
                              </th>

                              <th style={styles.th}>
                                Course Name
                              </th>

                              <th style={styles.th}>
                                Year Level
                              </th>

                              <th style={styles.th}>
                                Credits
                              </th>

                              <th style={styles.th}>
                                Grade
                              </th>

                              <th style={styles.th}>
                                Grade Point
                              </th>

                              <th style={styles.th}>
                                Status
                              </th>
                            </tr>
                          </thead>

                          <tbody>
                            {courses.map(
                              (course, courseIndex) => {
                                const gradePoints =
                                  getCourseGradePoints(
                                    course
                                  );

                                return (
                                  <tr
                                    key={
                                      course.id ||
                                      course.enrollmentId ||
                                      courseIndex
                                    }
                                  >
                                    <td style={styles.td}>
                                      <strong>
                                        {getCourseCode(
                                          course
                                        )}
                                      </strong>
                                    </td>

                                    <td style={styles.td}>
                                      {getCourseName(
                                        course
                                      )}
                                    </td>

                                    <td style={styles.td}>
                                      {course.yearLevel ? `Year ${course.yearLevel}` : "—"}
                                    </td>

                                    <td style={styles.td}>
                                      {getCourseCredits(
                                        course
                                      )}
                                    </td>

                                    <td style={styles.td}>
                                      <span
                                        style={
                                          getCourseGrade(
                                            course
                                          ) === "F"
                                            ? styles.failBadge
                                            : styles.gradeBadge
                                        }
                                      >
                                        {getCourseGrade(
                                          course
                                        )}
                                      </span>
                                    </td>

                                    <td style={styles.td}>
                                      {gradePoints !== null
                                        ? gradePoints.toFixed(2)
                                        : "—"}
                                    </td>

                                    <td style={styles.td}>
                                      {getCourseStatus(
                                        course
                                      )}
                                    </td>
                                  </tr>
                                );
                              }
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                }
              )
            )}
          </div>

          <div style={styles.card}>
            <h2 style={styles.sectionTitle}>
              Academic Summary
            </h2>

            <div style={styles.summaryGrid}>
              <div>
                <span style={styles.summaryLabel}>
                  Total Courses
                </span>

                <strong>
                  {summary.totalCourses ?? 0}
                </strong>
              </div>

              <div>
                <span style={styles.summaryLabel}>
                  Total Graded Credits
                </span>

                <strong>
                  {summary.totalGradedCredits ?? 0}
                </strong>
              </div>

              <div>
                <span style={styles.summaryLabel}>
                  Quality Points
                </span>

                <strong>
                  {Number(
                    summary.cumulativeQualityPoints ?? 0
                  ).toFixed(2)}
                </strong>
              </div>

              <div>
                <span style={styles.summaryLabel}>
                  Cumulative GPA
                </span>

                <strong style={styles.summaryGpa}>
                  {summary.cumulativeGPA == null
                    ? "—"
                    : Number(summary.cumulativeGPA).toFixed(2)}
                </strong>
              </div>
            </div>
          </div>
        </>
      )}

      {!studentLoading &&
        !transcript &&
        !error && (
          <div style={styles.emptyStateCard}>
            Select a student to view the transcript.
          </div>
        )}
    </div>
  );
}

const styles = {
  page: {
    padding: "28px",
    maxWidth: "1400px",
    margin: "0 auto"
  },

  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap"
  },

  title: {
    margin: 0,
    fontSize: "30px",
    color: "#1f2937"
  },

  subtitle: {
    marginTop: "8px",
    color: "#6b7280",
    fontSize: "15px"
  },

  primaryButton: {
    background: "#2563eb",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    padding: "12px 18px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer"
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.04)"
  },

  sectionTitle: {
    margin: "0 0 18px",
    fontSize: "20px",
    color: "#111827"
  },

  documentHeader: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "5px",
    textAlign: "center",
    color: "#334155",
    marginBottom: "18px"
  },

  universityName: {
    color: "#173b74",
    fontSize: "22px",
    letterSpacing: "0.04em"
  },

  documentTitle: {
    marginTop: "10px",
    color: "#172554",
    fontSize: "17px",
    letterSpacing: "0.08em"
  },

  copyLabel: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: "700",
    letterSpacing: "0.08em"
  },

  documentDivider: {
    height: "2px",
    background: "#1e3a8a",
    marginBottom: "18px"
  },

  transcriptDetailsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
    gap: "1px",
    marginTop: "18px",
    border: "1px solid #dbe3ef",
    background: "#dbe3ef"
  },

  transcriptDetail: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    minHeight: "54px",
    padding: "10px 12px",
    background: "#ffffff"
  },

  transcriptDetailLabel: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: "0.04em"
  },

  transcriptDetailValue: {
    color: "#1e293b",
    fontSize: "13px",
    overflowWrap: "anywhere"
  },

  profileHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    flexWrap: "wrap"
  },

  studentName: {
    margin: 0,
    fontSize: "24px",
    color: "#111827"
  },

  profileText: {
    margin: "7px 0 0",
    color: "#4b5563"
  },

  studentBadge: {
    padding: "8px 12px",
    borderRadius: "20px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "12px",
    fontWeight: "700"
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "16px",
    marginBottom: "20px"
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "20px",
    minHeight: "110px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between"
  },

  statLabel: {
    color: "#6b7280",
    fontSize: "13px",
    fontWeight: "600"
  },

  statValue: {
    color: "#111827",
    fontSize: "28px"
  },

  gpaValue: {
    color: "#16a34a",
    fontSize: "28px"
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    marginBottom: "12px",
    fontSize: "14px"
  },

  select: {
    width: "100%",
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    fontSize: "14px"
  },

  selectedStudent: {
    marginTop: "14px",
    padding: "10px 12px",
    background: "#f9fafb",
    borderRadius: "8px",
    color: "#374151"
  },

  loadingCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "30px",
    textAlign: "center",
    color: "#6b7280"
  },

  errorBox: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "12px 14px",
    borderRadius: "8px",
    marginBottom: "18px"
  },

  successBox: {
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#15803d",
    padding: "12px 14px",
    borderRadius: "8px",
    marginBottom: "18px"
  },

  semesterBlock: {
    marginBottom: "28px",
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    overflow: "hidden"
  },

  semesterHeader: {
    background: "#f9fafb",
    padding: "16px 18px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    flexWrap: "wrap"
  },

  semesterTitle: {
    margin: 0,
    fontSize: "17px",
    color: "#111827"
  },

  courseCount: {
    marginTop: "5px",
    color: "#6b7280",
    fontSize: "13px"
  },

  semesterGpa: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "4px",
    color: "#6b7280",
    fontSize: "12px"
  },

  cumulativeGpaLabel: {
    color: "#1d4ed8",
    fontWeight: "700"
  },

  tableWrapper: {
    overflowX: "auto"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse"
  },

  th: {
    textAlign: "left",
    padding: "13px",
    background: "#f3f4f6",
    borderBottom: "1px solid #e5e7eb",
    color: "#374151",
    fontSize: "13px"
  },

  td: {
    padding: "13px",
    borderBottom: "1px solid #f3f4f6",
    color: "#374151",
    fontSize: "14px"
  },

  gradeBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#ecfdf5",
    color: "#047857",
    fontWeight: "700"
  },

  failBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#fef2f2",
    color: "#b91c1c",
    fontWeight: "700"
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "20px"
  },

  summaryGridItem: {},

  summaryLabel: {
    display: "block",
    color: "#6b7280",
    fontSize: "13px",
    marginBottom: "6px"
  },

  summaryGpa: {
    color: "#16a34a",
    fontSize: "22px"
  },

  emptyState: {
    padding: "30px",
    textAlign: "center",
    color: "#6b7280"
  },

  emptyStateCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "40px",
    textAlign: "center",
    color: "#6b7280"
  }
};

export default Transcripts;
