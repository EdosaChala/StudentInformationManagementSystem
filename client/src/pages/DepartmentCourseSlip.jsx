import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getCourseSlipBatches,
  getCourseSlipBatch,
  generateCourseSlipBatch,
  sendCourseSlipBatch,
  downloadCourseSlipPdf,
} from "../services/courseSlipService";
import { getCourses } from "../services/api";

const API_BASE_URL = "http://localhost:5000/api";

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("sims_user") || "null");
  } catch {
    return null;
  }
}

async function apiFetch(endpoint) {
  const token = localStorage.getItem("sims_token");
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.message || "Request failed.");
  }
  return data;
}

function formatDate(dateValue) {
  if (!dateValue) return "—";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatStatus(status) {
  return String(status || "GENERATED")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function DepartmentCourseSlip() {
  const currentUser = getCurrentUser();
  const role = currentUser?.role || "DEPARTMENT_HEAD";
  const isDeptHead = role === "DEPARTMENT_HEAD";

  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [terms, setTerms] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courseCatalog, setCourseCatalog] = useState([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);

  const [loadingBatches, setLoadingBatches] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sendingId, setSendingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [formDepartmentId, setFormDepartmentId] = useState(
    currentUser?.departmentId ? String(currentUser.departmentId) : ""
  );
  const [formTermId, setFormTermId] = useState("");
  const [formYearLevel, setFormYearLevel] = useState("1");
  const [formGeneralCreditHours, setFormGeneralCreditHours] = useState("38");
  const [formNotes, setFormNotes] = useState("");
  const selectedDepartment = departments.find(
    (department) => String(department.id) === String(formDepartmentId)
  );
  const departmentDuration = Math.max(1, Math.min(10, Number(selectedDepartment?.durationYears || 4)));

  const [activeTab, setActiveTab] = useState("students"); // "students" | "courses"
  const [searchTerm, setSearchTerm] = useState("");

  // Load initial reference data (terms, departments, batches)
  const loadInitialData = useCallback(async () => {
    setLoadingBatches(true);
    setError("");

    try {
      const [termData, deptData, batchData, courseData] = await Promise.all([
        apiFetch("/academic-terms").catch(() => ({ terms: [] })),
        apiFetch("/academic-structure/departments").catch(() => ({ departments: [] })),
        getCourseSlipBatches().catch(() => ({ batches: [] })),
        getCourses().catch(() => ({ courses: [] })),
      ]);

      const termList = Array.isArray(termData) ? termData : termData?.terms || [];
      setTerms(termList);

      const currentTerm = termList.find((t) => t.isCurrent) || termList[0];
      if (currentTerm) {
        setFormTermId(String(currentTerm.id));
      }

      const deptList = Array.isArray(deptData) ? deptData : deptData?.departments || [];
      setDepartments(deptList);

      const courseList = Array.isArray(courseData)
        ? courseData
        : courseData?.courses || [];
      setCourseCatalog(courseList.filter((course) => course.status !== "INACTIVE"));

      if (isDeptHead && currentUser?.departmentId) {
        setFormDepartmentId(String(currentUser.departmentId));
      } else if (!formDepartmentId && deptList.length > 0) {
        setFormDepartmentId(String(deptList[0].id));
      }

      const batchList = Array.isArray(batchData?.batches) ? batchData.batches : [];
      setBatches(batchList);

      if (batchList.length > 0) {
        loadBatch(batchList[0].id);
      }
    } catch (err) {
      setError(err.message || "Failed to load course slip batches.");
    } finally {
      setLoadingBatches(false);
    }
  }, [isDeptHead, currentUser?.departmentId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    setSelectedCourseIds([]);
    setFormGeneralCreditHours("38");
  }, [formDepartmentId, formTermId, formYearLevel]);

  const availableCourses = useMemo(() => {
    const selectedTerm = terms.find((term) => String(term.id) === String(formTermId));
    const normalizeSemester = (value) => {
      const normalized = String(value || "").trim().toUpperCase();
      if (["1", "SEMESTER_I", "SEMESTER 1", "I"].includes(normalized)) return "I";
      if (["2", "SEMESTER_II", "SEMESTER 2", "II"].includes(normalized)) return "II";
      return normalized;
    };

    return courseCatalog
      .filter((course) => {
        if (formDepartmentId && Number(course.departmentId) !== Number(formDepartmentId)) {
          return false;
        }
        if (selectedTerm?.semester && course.semester) {
          return normalizeSemester(course.semester) === normalizeSemester(selectedTerm.semester);
        }
        return true;
      })
      .sort((a, b) => String(a.courseCode || "").localeCompare(String(b.courseCode || "")));
  }, [courseCatalog, formDepartmentId, formTermId, terms]);

  const selectedCourseCreditHours = useMemo(() => {
    return availableCourses
      .filter((course) => selectedCourseIds.includes(Number(course.id)))
      .reduce((sum, course) => sum + Number(course.creditHours || 0), 0);
  }, [availableCourses, selectedCourseIds]);

  function toggleCourse(courseId) {
    const id = Number(courseId);
    setSelectedCourseIds((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      const total = availableCourses
        .filter((course) => next.includes(Number(course.id)))
        .reduce((sum, course) => sum + Number(course.creditHours || 0), 0);
      setFormGeneralCreditHours(String(total || 0));
      return next;
    });
  }

  // Load one batch in detail
  async function loadBatch(batchId) {
    if (!batchId) return;
    setLoadingDetails(true);
    setError("");

    try {
      const response = await getCourseSlipBatch(batchId);
      if (response?.batch) {
        setSelectedBatch(response.batch);
      }
    } catch (err) {
      setError(err.message || "Failed to load course slip batch details.");
    } finally {
      setLoadingDetails(false);
    }
  }

  // Handle batch generation
  async function handleGenerateBatch(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!formDepartmentId) {
      setError("Please select a department.");
      return;
    }
    if (!formTermId) {
      setError("Please select an academic term.");
      return;
    }
    if (!formYearLevel) {
      setError("Please select a year of study.");
      return;
    }

    if (selectedCourseIds.length === 0) {
      setError("Please select at least one created course.");
      return;
    }

    if (
      !Number.isInteger(Number(formGeneralCreditHours)) ||
      Number(formGeneralCreditHours) <= 0
    ) {
      setError("Please enter a positive whole number for general credit hours.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await generateCourseSlipBatch({
        departmentId: Number(formDepartmentId),
        academicTermId: Number(formTermId),
        yearLevel: Number(formYearLevel),
        generalCreditHours: Number(formGeneralCreditHours),
        selectedCourseIds,
        notes: formNotes || null,
      });

      const skipped = Array.isArray(response?.skippedStudents) ? response.skippedStudents : [];
      if (skipped.length > 0) {
        const examples = skipped.slice(0, 3).map((student) =>
          `${student.fullName || student.studentId || "Student"}: ${student.reason}`
        ).join("; ");
        setSuccess(
          `Course-slip batch generated for ${response?.batch?.studentCount ?? "eligible"} eligible student(s). ${skipped.length} student(s) were excluded by CGPA/grade-finalization checks. ${examples}${skipped.length > 3 ? "; the first three examples are shown." : ""}`
        );
      } else {
        setSuccess("Course slip batch generated successfully!");
      }
      setModalOpen(false);
      setFormNotes("");
      setSelectedCourseIds([]);

      // Refresh list and select the newly generated batch
      const refreshed = await getCourseSlipBatches();
      const list = Array.isArray(refreshed?.batches) ? refreshed.batches : [];
      setBatches(list);

      const newBatchId = response?.batch?.id || list[0]?.id;
      if (newBatchId) {
        await loadBatch(newBatchId);
      }
    } catch (err) {
      setError(err.message || "Failed to generate course slip batch.");
    } finally {
      setSubmitting(false);
    }
  }

  // Handle sending a batch to students
  async function handleSendBatch(batchId) {
    if (!batchId) return;

    const confirmed = window.confirm(
      "Are you sure you want to send this course slip batch to the students registered for its selected academic term? Each student in the batch will receive a notification and access to view and download their slip."
    );
    if (!confirmed) return;

    setError("");
    setSuccess("");
    setSendingId(batchId);

    try {
      const result = await sendCourseSlipBatch(batchId);
      setSuccess(
        result.alreadySent
          ? "This batch was already sent."
          : `Course slips sent successfully! ${result.sentCount || 0} students notified.`
      );

      // Refresh batch details
      await loadBatch(batchId);

      // Refresh batches list
      const refreshed = await getCourseSlipBatches();
      setBatches(Array.isArray(refreshed?.batches) ? refreshed.batches : []);
    } catch (err) {
      setError(err.message || "Failed to send course slips.");
    } finally {
      setSendingId(null);
    }
  }

  // Handle individual slip PDF download
  async function handleDownloadSlipPdf(slipId, studentId) {
    if (!slipId) return;
    setError("");
    setDownloadingId(slipId);

    try {
      const blob = await downloadCourseSlipPdf(slipId);
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `course-slip-${studentId || slipId}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Failed to download course slip PDF.");
    } finally {
      setDownloadingId(null);
    }
  }

  // Summary statistics
  const stats = useMemo(() => {
    const totalBatches = batches.length;
    const sentBatches = batches.filter((b) => b.status === "SENT").length;
    const draftBatches = batches.filter((b) => b.status === "GENERATED").length;
    const totalStudents = batches.reduce(
      (sum, b) => sum + Number(b.studentCount || 0),
      0
    );
    return { totalBatches, sentBatches, draftBatches, totalStudents };
  }, [batches]);

  // Filtered students in the selected batch
  const filteredSlips = useMemo(() => {
    if (!selectedBatch?.slips) return [];
    if (!searchTerm.trim()) return selectedBatch.slips;
    const q = searchTerm.toLowerCase();
    return selectedBatch.slips.filter((slip) => {
      const s = slip.student;
      const id = String(s?.studentId || "").toLowerCase();
      const first = String(s?.firstName || "").toLowerCase();
      const last = String(s?.lastName || "").toLowerCase();
      const prog = String(s?.program?.name || "").toLowerCase();
      return id.includes(q) || first.includes(q) || last.includes(q) || prog.includes(q);
    });
  }, [selectedBatch, searchTerm]);

  // Distinct courses in the selected batch (from first slip items)
  const batchCourses = useMemo(() => {
    if (!selectedBatch?.slips || selectedBatch.slips.length === 0) return [];
    // The items on the slips represent the courses
    const allItems = selectedBatch.slips.flatMap((s) => s.items || []);
    const uniqueMap = new Map();
    for (const item of allItems) {
      if (!uniqueMap.has(item.courseCode)) {
        uniqueMap.set(item.courseCode, item);
      }
    }
    return Array.from(uniqueMap.values()).sort(
      (a, b) => Number(a.sequenceNo || 0) - Number(b.sequenceNo || 0)
    );
  }, [selectedBatch]);

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* Page Header */}
        <header style={styles.header}>
          <div>
            <div style={styles.eyebrow}>DEPARTMENT HEAD WORKFLOW</div>
            <h1 style={styles.title}>Course Slip Management</h1>
            <p style={styles.subtitle}>
              Generate, verify, and publish curriculum-based course slips only for students
              registered in the selected academic term, department, and year level.
            </p>
          </div>

          <div style={styles.headerActions}>
            <button
              type="button"
              onClick={loadInitialData}
              disabled={loadingBatches}
              style={styles.secondaryButton}
            >
              ↻ Refresh
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              style={styles.primaryButton}
            >
              + Generate Batch
            </button>
          </div>
        </header>

        {/* Alerts */}
        {error && (
          <div style={styles.errorBox}>
            <span>⚠️</span>
            <div style={{ flex: 1 }}>{error}</div>
            <button
              type="button"
              onClick={() => setError("")}
              style={styles.closeAlertBtn}
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div style={styles.successBox}>
            <span>✓</span>
            <div style={{ flex: 1 }}>{success}</div>
            <button
              type="button"
              onClick={() => setSuccess("")}
              style={styles.closeAlertBtn}
            >
              ×
            </button>
          </div>
        )}

        {/* Stats Strip */}
        <div style={styles.statsStrip}>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Total Batches</span>
            <strong style={styles.statValue}>{stats.totalBatches}</strong>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Published (Sent)</span>
            <strong style={{ ...styles.statValue, color: "#16a34a" }}>
              {stats.sentBatches}
            </strong>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Pending Drafts</span>
            <strong style={{ ...styles.statValue, color: "#d97706" }}>
              {stats.draftBatches}
            </strong>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Total Slips Generated</span>
            <strong style={{ ...styles.statValue, color: "#2563eb" }}>
              {stats.totalStudents}
            </strong>
          </div>
        </div>

        {/* Main Master-Detail Layout */}
        <div style={styles.layout}>
          {/* LEFT: Batch List */}
          <section style={styles.batchListCard}>
            <div style={styles.cardHeader}>
              <h2 style={styles.cardTitle}>Generated Batches</h2>
              <span style={styles.badge}>{batches.length} batches</span>
            </div>

            {loadingBatches ? (
              <div style={styles.emptyState}>Loading course slip batches...</div>
            ) : batches.length === 0 ? (
              <div style={styles.emptyState}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📑</div>
                <strong>No course slip batches yet</strong>
                <p style={{ margin: "6px 0 14px", color: "#64748b", fontSize: 13 }}>
                  Click "Generate Batch" to produce course slips for your department's students.
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  style={styles.primaryButton}
                >
                  Generate First Batch
                </button>
              </div>
            ) : (
              <div style={styles.batchList}>
                {batches.map((batch) => {
                  const isSelected = selectedBatch?.id === batch.id;
                  const isSent = batch.status === "SENT";

                  return (
                    <div
                      key={batch.id}
                      onClick={() => loadBatch(batch.id)}
                      style={{
                        ...styles.batchItem,
                        borderColor: isSelected ? "#2563eb" : "#e2e8f0",
                        background: isSelected ? "#eff6ff" : "#ffffff",
                      }}
                    >
                      <div style={styles.batchItemTop}>
                        <span style={styles.batchYearBadge}>
                          Year {batch.yearLevel}
                        </span>
                        <span
                          style={{
                            ...styles.statusBadge,
                            background: isSent ? "#dcfce7" : "#fef3c7",
                            color: isSent ? "#166534" : "#92400e",
                          }}
                        >
                          {formatStatus(batch.status)}
                        </span>
                      </div>

                      <div style={styles.batchItemTitle}>
                        {batch.department?.name || "Department"}
                      </div>

                      <div style={styles.batchItemMeta}>
                        <div>
                          <strong>Term:</strong> {batch.academicTerm?.academicYear} •
                          Semester {batch.academicTerm?.semester}
                        </div>
                        <div>
                          <strong>Students:</strong> {batch.studentCount || 0} •{" "}
                          <strong>Courses:</strong> {batch.totalCourseCount || 0}
                        </div>
                        <div style={{ color: "#94a3b8", fontSize: 11, marginTop: 4 }}>
                          Generated {formatDate(batch.generatedAt)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT: Batch Inspector / Detail */}
          <section style={styles.detailCard}>
            {loadingDetails ? (
              <div style={styles.emptyState}>Loading batch details...</div>
            ) : !selectedBatch ? (
              <div style={styles.emptyState}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
                <strong>Select a batch to inspect</strong>
                <p style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>
                  Select a generated course-slip batch from the left to view enrolled students,
                  review included courses, and send slips to students.
                </p>
              </div>
            ) : (
              <div>
                {/* Batch Inspector Header */}
                <div style={styles.detailHeader}>
                  <div>
                    <div style={styles.detailEyebrow}>BATCH #{selectedBatch.id}</div>
                    <h2 style={styles.detailTitle}>
                      {selectedBatch.department?.name || "Department"} — Year{" "}
                      {selectedBatch.yearLevel}
                    </h2>
                    <div style={styles.detailSubtitle}>
                      Academic Year {selectedBatch.academicTerm?.academicYear} • Semester{" "}
                      {selectedBatch.academicTerm?.semester}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <span
                      style={{
                        ...styles.statusBadgeLarge,
                        background:
                          selectedBatch.status === "SENT" ? "#dcfce7" : "#fef3c7",
                        color:
                          selectedBatch.status === "SENT" ? "#166534" : "#92400e",
                      }}
                    >
                      {formatStatus(selectedBatch.status)}
                    </span>

                    {selectedBatch.status === "GENERATED" && (
                      <button
                        type="button"
                        onClick={() => handleSendBatch(selectedBatch.id)}
                        disabled={sendingId === selectedBatch.id}
                        style={styles.sendButton}
                      >
                        {sendingId === selectedBatch.id
                          ? "Sending..."
                          : "🚀 Send to Students"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Batch Info Grid */}
                <div style={styles.batchMetaGrid}>
                  <div>
                    <span style={styles.metaLabel}>Total Students</span>
                    <strong style={styles.metaVal}>{selectedBatch.studentCount || 0}</strong>
                  </div>
                  <div>
                    <span style={styles.metaLabel}>Total Courses</span>
                    <strong style={styles.metaVal}>{selectedBatch.totalCourseCount || 0}</strong>
                  </div>
                  <div>
                    <span style={styles.metaLabel}>General Credit Hours</span>
                    <strong style={styles.metaVal}>{selectedBatch.generalCreditHours || "—"}</strong>
                  </div>
                  <div>
                    <span style={styles.metaLabel}>Generated By</span>
                    <strong style={styles.metaVal}>
                      {selectedBatch.generator
                        ? `${selectedBatch.generator.firstName || ""} ${
                            selectedBatch.generator.lastName || ""
                          }`.trim() || selectedBatch.generator.email
                        : "SIMS"}
                    </strong>
                  </div>
                  <div>
                    <span style={styles.metaLabel}>Sent Status</span>
                    <strong style={styles.metaVal}>
                      {selectedBatch.sentAt
                        ? `Sent on ${formatDate(selectedBatch.sentAt)}`
                        : "Not yet published"}
                    </strong>
                  </div>
                </div>

                {selectedBatch.notes && (
                  <div style={styles.notesBox}>
                    <strong>Remarks:</strong> {selectedBatch.notes}
                  </div>
                )}

                {/* Tabs */}
                <div style={styles.tabsBar}>
                  <button
                    type="button"
                    onClick={() => setActiveTab("students")}
                    style={{
                      ...styles.tabBtn,
                      ...(activeTab === "students" ? styles.activeTabBtn : {}),
                    }}
                  >
                    Students ({selectedBatch.slips?.length || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("courses")}
                    style={{
                      ...styles.tabBtn,
                      ...(activeTab === "courses" ? styles.activeTabBtn : {}),
                    }}
                  >
                    Included Courses ({batchCourses.length})
                  </button>
                </div>

                {/* TAB 1: Students */}
                {activeTab === "students" && (
                  <div>
                    <div style={styles.tableSearchRow}>
                      <input
                        type="text"
                        placeholder="Search student ID, name, or program..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={styles.searchInput}
                      />
                    </div>

                    <div style={styles.tableWrapper}>
                      <table style={styles.table}>
                        <thead>
                          <tr>
                            <th>Student ID</th>
                            <th>Name</th>
                            <th>Program</th>
                            <th>Curriculum</th>
                            <th>Slip Status</th>
                            <th>Courses</th>
                            <th style={{ textAlign: "right" }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredSlips.length === 0 ? (
                            <tr>
                              <td colSpan={7} style={{ textAlign: "center", padding: 24 }}>
                                No students match the filter.
                              </td>
                            </tr>
                          ) : (
                            filteredSlips.map((slip) => {
                              const s = slip.student;
                              const isDownloading = downloadingId === slip.id;

                              return (
                                <tr key={slip.id}>
                                  <td>
                                    <strong style={{ color: "#1e40af" }}>
                                      {s?.studentId || "—"}
                                    </strong>
                                  </td>
                                  <td>
                                    {s
                                      ? `${s.firstName || ""} ${s.lastName || ""}`.trim()
                                      : "Unknown"}
                                  </td>
                                  <td>{s?.program?.name || "—"}</td>
                                  <td>{s?.curriculum?.name || "—"}</td>
                                  <td>
                                    <span
                                      style={{
                                        ...styles.statusBadgeSmall,
                                        background:
                                          slip.status === "DOWNLOADED"
                                            ? "#dbeafe"
                                            : slip.status === "VIEWED"
                                            ? "#e0e7ff"
                                            : slip.status === "SENT"
                                            ? "#dcfce7"
                                            : "#f1f5f9",
                                        color:
                                          slip.status === "DOWNLOADED"
                                            ? "#1e40af"
                                            : slip.status === "VIEWED"
                                            ? "#4338ca"
                                            : slip.status === "SENT"
                                            ? "#166534"
                                            : "#475569",
                                      }}
                                    >
                                      {formatStatus(slip.status)}
                                    </span>
                                  </td>
                                  <td>{slip.items?.length || 0} courses</td>
                                  <td style={{ textAlign: "right" }}>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDownloadSlipPdf(slip.id, s?.studentId)
                                      }
                                      disabled={isDownloading}
                                      style={styles.pdfDownloadBtn}
                                      title="Download student course slip PDF"
                                    >
                                      {isDownloading ? "..." : "📄 PDF"}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* TAB 2: Courses */}
                {activeTab === "courses" && (
                  <div style={styles.tableWrapper}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Course Code</th>
                          <th>Course Name</th>
                          <th>Credits</th>
                          <th>Lec. Hr</th>
                          <th>Lab. Hr</th>
                          <th>Tut. Hr</th>
                            <th>HS Hr</th>
                            <th>Category</th>
                            <th>Option</th>
                            <th>Remark</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batchCourses.length === 0 ? (
                          <tr>
                            <td colSpan={11} style={{ textAlign: "center", padding: 24 }}>
                              No courses found in this batch.
                            </td>
                          </tr>
                        ) : (
                          batchCourses.map((c, i) => (
                            <tr key={c.courseCode || i}>
                              <td>{c.sequenceNo || i + 1}</td>
                              <td>
                                <strong style={{ color: "#1e40af" }}>
                                  {c.courseCode}
                                </strong>
                              </td>
                              <td>{c.courseName}</td>
                              <td>{c.creditHours}</td>
                              <td>{c.lectureHours || 0}</td>
                              <td>{c.labHours || 0}</td>
                              <td>{c.tutorialHours || 0}</td>
                              <td>{c.hsHours || 0}</td>
                              <td>{c.category || "—"}</td>
                              <td>{c.option || "—"}</td>
                              <td>{c.remark || "—"}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Modal: Generate Course Slip Batch */}
        {modalOpen && (
          <div style={styles.modalOverlay}>
            <div style={styles.modalCard}>
              <div style={styles.modalHeader}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 20 }}>
                    Generate Course Slip Batch
                  </h3>
                  <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: 13 }}>
                    Generates standardized course slips for all active students in the selected
                    year level using accredited curriculum courses.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  style={styles.closeModalBtn}
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleGenerateBatch} style={{ marginTop: 18 }}>
                {/* Department */}
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Department</label>
                  <select
                    value={formDepartmentId}
                    onChange={(e) => {
                      setFormDepartmentId(e.target.value);
                      setFormYearLevel("1");
                    }}
                    disabled={isDeptHead}
                    style={styles.formSelect}
                    required
                  >
                    <option value="">Select Department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} {d.code ? `(${d.code})` : ""}
                      </option>
                    ))}
                  </select>
                  {isDeptHead && (
                    <small style={{ color: "#64748b", fontSize: 11 }}>
                      Locked to your assigned department.
                    </small>
                  )}
                </div>

                {/* Academic Term */}
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Academic Term</label>
                  <select
                    value={formTermId}
                    onChange={(e) => setFormTermId(e.target.value)}
                    style={styles.formSelect}
                    required
                  >
                    <option value="">Select Academic Term...</option>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.academicYear} — Semester {t.semester}{" "}
                        {t.isCurrent ? "★ (Current)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Year Level */}
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Year of Study</label>
                  <select
                    value={formYearLevel}
                    onChange={(e) => setFormYearLevel(e.target.value)}
                    style={styles.formSelect}
                    required
                  >
                    {Array.from({ length: departmentDuration }, (_, index) => index + 1).map((year) => (
                      <option key={year} value={String(year)}>
                        Year {year}{year === 1 ? " (Freshman)" : year === departmentDuration ? " (Final Year)" : ""}
                      </option>
                    ))}
                  </select>
                  <small style={{ color: "#64748b", fontSize: 11 }}>
                    This department has {departmentDuration} year level{departmentDuration === 1 ? "" : "s"}.
                  </small>
                </div>

                {/* General credit hours */}
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>General Credit Hours</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={formGeneralCreditHours}
                    onChange={(e) => setFormGeneralCreditHours(e.target.value)}
                    style={styles.formInput}
                    required
                  />
                  <small style={{ color: "#64748b", fontSize: 11 }}>
                    Automatically calculated from the selected courses.
                  </small>
                </div>

                <div style={{ ...styles.formGroup, gridColumn: "1 / -1" }}>
                  <label style={styles.formLabel}>Courses for This Course Slip</label>
                  {availableCourses.length === 0 ? (
                    <div style={styles.coursePickerEmpty}>
                      No active courses have been created for this department yet.
                    </div>
                  ) : (
                    <div style={styles.coursePicker}>
                      {availableCourses.map((course) => {
                        const checked = selectedCourseIds.includes(Number(course.id));
                        return (
                          <label key={course.id} style={styles.coursePickerRow}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCourse(course.id)}
                            />
                            <span style={{ flex: 1 }}>
                              <strong>{course.courseCode}</strong> — {course.courseName}
                            </span>
                            <span>{course.creditHours || 0} credit hours</span>
                          </label>
                        );
                      })}
                      <div style={styles.coursePickerTotal}>
                        Selected total: <strong>{selectedCourseCreditHours}</strong> credit hours
                      </div>
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>
                    Official Remarks / Notes (Optional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Regular semester registration slip. Please consult your academic advisor for changes."
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    style={styles.formTextarea}
                  />
                </div>

                <div style={styles.modalActions}>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    disabled={submitting}
                    style={styles.secondaryButton}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={styles.primaryButton}
                  >
                    {submitting ? "Generating..." : "Generate Batch"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f8fafc",
    padding: "24px",
    fontFamily: "Inter, Segoe UI, Roboto, Arial, sans-serif",
    color: "#0f172a",
  },
  container: {
    maxWidth: 1400,
    margin: "0 auto",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    marginBottom: 20,
    flexWrap: "wrap",
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.2,
    color: "#2563eb",
    marginBottom: 4,
  },
  title: {
    margin: 0,
    fontSize: 28,
    fontWeight: 800,
    color: "#0f172a",
  },
  subtitle: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: 14,
    maxWidth: 680,
  },
  headerActions: {
    display: "flex",
    gap: 10,
    alignItems: "center",
  },
  primaryButton: {
    padding: "10px 18px",
    borderRadius: 8,
    border: 0,
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 700,
    fontSize: 13,
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(37,99,235,0.25)",
  },
  secondaryButton: {
    padding: "10px 16px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#334155",
    fontWeight: 600,
    fontSize: 13,
    cursor: "pointer",
  },
  sendButton: {
    padding: "8px 16px",
    borderRadius: 8,
    border: 0,
    background: "#16a34a",
    color: "#ffffff",
    fontWeight: 700,
    fontSize: 13,
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(22,163,74,0.25)",
  },
  pdfDownloadBtn: {
    padding: "6px 12px",
    borderRadius: 6,
    border: "1px solid #bfdbfe",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
  },
  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "12px 16px",
    marginBottom: 16,
    borderRadius: 8,
    background: "#fef2f2",
    border: "1px solid #fecdd3",
    color: "#991b1b",
    fontSize: 13,
  },
  successBox: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "12px 16px",
    marginBottom: 16,
    borderRadius: 8,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    fontSize: 13,
  },
  closeAlertBtn: {
    border: 0,
    background: "transparent",
    fontSize: 18,
    cursor: "pointer",
    color: "inherit",
  },
  statsStrip: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: 14,
    marginBottom: 22,
  },
  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: "16px 20px",
  },
  statLabel: {
    display: "block",
    fontSize: 12,
    color: "#64748b",
    fontWeight: 600,
    marginBottom: 6,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 800,
    color: "#0f172a",
  },
  layout: {
    display: "grid",
    gridTemplateColumns: "360px 1fr",
    gap: 20,
    alignItems: "start",
  },
  batchListCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 18,
    maxHeight: "calc(100vh - 240px)",
    display: "flex",
    flexDirection: "column",
  },
  detailCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 24,
    minHeight: 500,
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  cardTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 800,
  },
  badge: {
    padding: "4px 8px",
    borderRadius: 999,
    background: "#f1f5f9",
    color: "#475569",
    fontSize: 11,
    fontWeight: 700,
  },
  batchList: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    overflowY: "auto",
    paddingRight: 4,
  },
  batchItem: {
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    padding: 14,
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  batchItemTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  batchYearBadge: {
    fontSize: 12,
    fontWeight: 800,
    color: "#1d4ed8",
    background: "#dbeafe",
    padding: "3px 8px",
    borderRadius: 6,
  },
  statusBadge: {
    fontSize: 10,
    fontWeight: 800,
    padding: "3px 8px",
    borderRadius: 999,
  },
  statusBadgeLarge: {
    fontSize: 12,
    fontWeight: 800,
    padding: "6px 12px",
    borderRadius: 999,
  },
  statusBadgeSmall: {
    fontSize: 10,
    fontWeight: 800,
    padding: "3px 7px",
    borderRadius: 999,
  },
  batchItemTitle: {
    fontSize: 14,
    fontWeight: 700,
    color: "#0f172a",
    marginBottom: 6,
  },
  batchItemMeta: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 1.5,
  },
  detailHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 18,
    borderBottom: "1px solid #e2e8f0",
    marginBottom: 18,
    gap: 16,
    flexWrap: "wrap",
  },
  detailEyebrow: {
    fontSize: 11,
    fontWeight: 800,
    color: "#2563eb",
    letterSpacing: 1.1,
  },
  detailTitle: {
    margin: "4px 0 0",
    fontSize: 22,
    fontWeight: 800,
    color: "#0f172a",
  },
  detailSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: 13,
  },
  batchMetaGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
    padding: 14,
    background: "#f8fafc",
    borderRadius: 10,
    marginBottom: 16,
  },
  metaLabel: {
    display: "block",
    fontSize: 11,
    color: "#64748b",
    marginBottom: 4,
  },
  metaVal: {
    fontSize: 14,
    color: "#0f172a",
  },
  notesBox: {
    padding: 12,
    borderRadius: 8,
    background: "#fffbeb",
    border: "1px solid #fef3c7",
    color: "#92400e",
    fontSize: 13,
    marginBottom: 16,
  },
  tabsBar: {
    display: "flex",
    gap: 8,
    borderBottom: "1px solid #e2e8f0",
    marginBottom: 16,
  },
  tabBtn: {
    padding: "10px 16px",
    border: 0,
    background: "transparent",
    color: "#64748b",
    fontWeight: 700,
    fontSize: 13,
    cursor: "pointer",
    borderBottom: "2px solid transparent",
  },
  activeTabBtn: {
    color: "#2563eb",
    borderBottomColor: "#2563eb",
  },
  tableSearchRow: {
    marginBottom: 12,
  },
  searchInput: {
    width: "100%",
    height: 40,
    padding: "0 14px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 13,
    outline: "none",
    boxSizing: "border-box",
  },
  tableWrapper: {
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
    textAlign: "left",
  },
  emptyState: {
    padding: 40,
    textAlign: "center",
    color: "#64748b",
  },
  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: "rgba(15,23,42,0.5)",
    display: "grid",
    placeItems: "center",
    zIndex: 1000,
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "calc(100vh - 32px)",
    background: "#ffffff",
    borderRadius: 16,
    padding: 24,
    boxSizing: "border-box",
    overflowY: "auto",
    boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  closeModalBtn: {
    border: 0,
    background: "transparent",
    fontSize: 24,
    color: "#64748b",
    cursor: "pointer",
  },
  formGroup: {
    marginBottom: 14,
  },
  formLabel: {
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    color: "#334155",
    marginBottom: 6,
  },
  formSelect: {
    width: "100%",
    height: 42,
    padding: "0 12px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 13,
    background: "#ffffff",
    boxSizing: "border-box",
  },
  formInput: {
    width: "100%",
    height: 42,
    padding: "0 12px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 13,
    boxSizing: "border-box",
  },
  formTextarea: {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 13,
    boxSizing: "border-box",
    resize: "vertical",
  },
  coursePicker: {
    maxHeight: 260,
    overflowY: "auto",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    padding: 8,
    background: "#f8fafc",
  },
  coursePickerRow: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    padding: "9px 8px",
    borderBottom: "1px solid #e2e8f0",
    fontSize: 12,
  },
  coursePickerTotal: {
    padding: "11px 8px 4px",
    color: "#1d4ed8",
    fontSize: 12,
  },
  coursePickerEmpty: {
    border: "1px dashed #cbd5e1",
    borderRadius: 8,
    padding: 14,
    color: "#64748b",
    fontSize: 12,
  },
  modalActions: {
    position: "sticky",
    bottom: 0,
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 20,
    paddingTop: 12,
    background: "#ffffff",
  },
};
