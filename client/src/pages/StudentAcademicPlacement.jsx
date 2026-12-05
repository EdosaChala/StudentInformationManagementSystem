
import { useEffect, useMemo, useState } from "react";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";

import {
  getMyAcademicPlacement,
  getAllStudentAcademicPlacements,
  getStudentAcademicPlacement,
  getAvailablePrograms,
  getMyStudentAcademicProgression,
  updateMyStudentAcademicPreferences,
  getStudentAcademicProgressions,
  getStudentAcademicCapacities,
  updateStudentAcademicCapacity,
  allocateStudentAcademicDepartments,
  assignStudentAcademicDepartment,
  getProgramCurricula,
  assignStudentAcademicPlacement,
  removeStudentAcademicPlacement,
} from "../services/studentAcademicApi";

function getCurrentUser() {
  try {
    return JSON.parse(
      localStorage.getItem("sims_user") || "null"
    );
  } catch {
    return null;
  }
}

function RegistrarAcademicLists({ candidates = [], departments = [], canManuallyAssign = false, onManualAssign, error = "" }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [selectedPlacement, setSelectedPlacement] = useState(null);
  const [selectedAcademicGpa, setSelectedAcademicGpa] = useState(null);
  const [manualDepartmentId, setManualDepartmentId] = useState("");
  const [assigningDepartment, setAssigningDepartment] = useState(false);
  const [assignmentMessage, setAssignmentMessage] = useState("");
  const [assignmentError, setAssignmentError] = useState("");
  const [loadingPlacement, setLoadingPlacement] = useState(false);
  const [placementError, setPlacementError] = useState("");

  useEffect(() => {
    if (!selectedStudentId) return;
    const latestCandidate = candidates.find(
      (candidate) => String(candidate.student?.id) === selectedStudentId
    );
    if (latestCandidate) {
      setSelectedCandidate(latestCandidate);
      setSelectedAcademicGpa(latestCandidate.academicGpa || null);
      setManualDepartmentId(String(latestCandidate.progression?.allocatedDepartmentId || ""));
    }
  }, [candidates, selectedStudentId]);

  async function selectStudent(candidate) {
    const studentId = candidate?.student?.id;
    if (!studentId) return;
    setSelectedStudentId(String(studentId));
    setSelectedCandidate(candidate);
    setSelectedPlacement(null);
    setSelectedAcademicGpa(candidate.academicGpa || null);
    setManualDepartmentId(String(candidate.progression?.allocatedDepartmentId || ""));
    setAssignmentMessage("");
    setAssignmentError("");
    setPlacementError("");
    setLoadingPlacement(true);
    try {
      setSelectedPlacement(await getStudentAcademicPlacement(studentId));
    } catch (requestError) {
      setPlacementError(requestError.message || "Could not load this student's academic information.");
    } finally {
      setLoadingPlacement(false);
    }
  }

  async function handleManualDepartmentSubmit(event) {
    event.preventDefault();
    const studentId = selectedCandidate?.student?.id;
    const departmentId = Number(manualDepartmentId);
    if (!studentId || !Number.isInteger(departmentId) || departmentId <= 0) {
      setAssignmentError("Choose a department before assigning this student.");
      return;
    }
    try {
      setAssigningDepartment(true);
      setAssignmentError("");
      setAssignmentMessage("");
      const result = await onManualAssign(studentId, departmentId);
      setSelectedCandidate((current) => current ? {
        ...current,
        progression: result.progression || current.progression,
        student: {
          ...current.student,
          departmentId,
          departmentProgram: departments.find((department) => Number(department.id) === departmentId)?.program || current.student.departmentProgram,
          departmentName: result.progression?.allocatedDepartmentName ||
            departments.find((department) => Number(department.id) === departmentId)?.name || current.student.departmentName,
        },
      } : current);
      setAssignmentMessage(result.message || "Department assigned manually.");
    } catch (requestError) {
      setAssignmentError(requestError.message || "Could not assign this department.");
    } finally {
      setAssigningDepartment(false);
    }
  }

  const freshmanCandidates = useMemo(
    () => candidates.filter((candidate) => {
      const progression = candidate.progression || {};
      return Number(candidate.student?.yearLevel) === 1 ||
        Number(progression.freshmanEnrollmentCount || 0) > 0 ||
        Boolean(candidate.student?.departmentName);
    }),
    [candidates]
  );

  const filteredStudents = useMemo(() => freshmanCandidates.filter((candidate) => {
    const searchValue = search.trim().toLowerCase();
    const student = candidate.student || {};
    const progression = candidate.progression || {};
    const hasDepartment = Boolean(
      progression.allocatedDepartmentName ||
      candidate.student?.departmentName
    );
    const statusMatches = statusFilter === "ALL" ||
      (statusFilter === "QUALIFIED" && progression.academicallyEligible) ||
      (statusFilter === "ASSIGNED" && hasDepartment) ||
      (statusFilter === "AWAITING" && !hasDepartment);
    const searchableText = [
      student.studentId,
      student.fullName,
      student.firstName,
      student.lastName,
      progression.allocatedDepartmentName,
      student.departmentName,
    ].filter(Boolean).join(" ").toLowerCase();
    return (!searchValue || searchableText.includes(searchValue)) && statusMatches;
  }), [freshmanCandidates, search, statusFilter]);
  const tablePagination = usePagination(filteredStudents, [search, statusFilter].join("|"));

  const statusCounts = useMemo(() => {
    return freshmanCandidates.reduce((counts, candidate) => {
      const progression = candidate.progression || {};
      const hasDepartment = Boolean(
        progression.allocatedDepartmentName ||
        candidate.student?.departmentName
      );
      counts.total += 1;
      if (progression.academicallyEligible) counts.qualified += 1;
      if (hasDepartment) counts.assigned += 1;
      else counts.awaiting += 1;
      return counts;
    }, { total: 0, qualified: 0, assigned: 0, awaiting: 0 });
  }, [freshmanCandidates]);

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", padding: "30px", boxSizing: "border-box" }}>
      <div style={{ maxWidth: "1400px", margin: "0 auto" }}>
        <div style={{ marginBottom: "22px" }}>
          <div style={{ color: "#2563eb", fontSize: "12px", fontWeight: "800", letterSpacing: "1px", textTransform: "uppercase" }}>
            Admin / Registrar Academic Students
          </div>
          <h1 style={{ margin: "7px 0 8px", fontSize: "32px", color: "#0f172a" }}>
            Student Academic Directory
          </h1>
          <p style={{ margin: 0, color: "#64748b" }}>
            Semester GPA includes all approved courses in that term; Cumulative GPA includes all approved course history.
          </p>
        </div>

        {error && <div style={{ marginBottom: "16px", padding: "12px 14px", borderRadius: "9px", border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b" }}>{error}</div>}

        <section style={{ background: "#ffffff", border: "1px solid #dbe3ef", borderRadius: "16px", overflow: "hidden", boxShadow: "0 8px 25px rgba(15,23,42,0.04)" }}>
          <div style={{ padding: "18px 20px", borderBottom: "1px solid #e2e8f0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "16px", flexWrap: "wrap" }}>
              <div>
                <div style={{ color: "#2563eb", fontSize: "11px", fontWeight: "800", letterSpacing: "0.08em", textTransform: "uppercase" }}>Academic student directory</div>
                <h2 style={{ margin: "5px 0 3px", color: "#0f172a", fontSize: "20px" }}>Freshman academic overview</h2>
                <p style={{ margin: 0, color: "#64748b", fontSize: "12px" }}>Compare placement, GPA, and eligibility in one operational table.</p>
              </div>
              <strong style={{ color: "#334155", fontSize: "13px" }}>{filteredStudents.length} matching student{filteredStudents.length === 1 ? "" : "s"}</strong>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap", marginTop: "16px" }}>
              <input
                type="search"
                placeholder="Search student name or ID..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search academic students"
                style={{ flex: "1 1 280px", minWidth: "240px", padding: "10px 12px", border: "1px solid #cbd5e1", borderRadius: "9px", boxSizing: "border-box", background: "#ffffff", color: "#0f172a" }}
              />
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }} role="group" aria-label="Filter academic students">
                {[
                  ["ALL", `All ${statusCounts.total}`],
                  ["ASSIGNED", `Assigned ${statusCounts.assigned}`],
                  ["AWAITING", `Awaiting ${statusCounts.awaiting}`],
                  ["QUALIFIED", `Qualified ${statusCounts.qualified}`],
                ].map(([value, label]) => (
                  <button key={value} type="button" onClick={() => setStatusFilter(value)} aria-pressed={statusFilter === value} style={{ padding: "9px 11px", border: statusFilter === value ? "1px solid #2563eb" : "1px solid #dbe3ef", borderRadius: "8px", background: statusFilter === value ? "#eff6ff" : "#ffffff", color: statusFilter === value ? "#1d4ed8" : "#475569", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>{label}</button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", minWidth: "940px", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                  {[
                    "Student",
                    "Department",
                    "Program",
                    "Cumulative GPA",
                    "Semester GPA",
                    "Eligibility",
                    "Action",
                  ].map((heading) => <th key={heading} scope="col" style={{ padding: "11px 14px", color: "#64748b", fontSize: "10px", fontWeight: "800", letterSpacing: "0.06em", textTransform: "uppercase", whiteSpace: "nowrap" }}>{heading}</th>)}
                </tr>
              </thead>
              <tbody>
                {tablePagination.visibleItems.map((candidate) => {
                  const student = candidate.student || {};
                  const progression = candidate.progression || {};
                  const department = progression.allocatedDepartmentName || student.departmentName;
                  const program = candidate.academic?.program || (student.departmentProgram ? { name: student.departmentProgram } : null);
                  const selected = String(student.id) === selectedStudentId;
                  return (
                    <tr key={student.id} style={{ background: selected ? "#eff6ff" : "#ffffff", borderBottom: "1px solid #eef2f7" }}>
                      <td style={{ padding: "13px 14px", minWidth: "190px" }}>
                        <button type="button" onClick={() => selectStudent(candidate)} style={{ display: "block", padding: 0, border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>
                          <strong style={{ display: "block", color: "#0f172a", fontSize: "13px" }}>{student.fullName || `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Unnamed student"}</strong>
                          <span style={{ display: "block", marginTop: "3px", color: "#64748b", fontSize: "11px" }}>{student.studentId || "No student ID"}</span>
                        </button>
                      </td>
                      <td style={{ padding: "13px 14px", color: "#334155", fontSize: "12px" }}>{department || <span style={{ color: "#94a3b8" }}>Not assigned</span>}</td>
                      <td style={{ padding: "13px 14px", color: "#334155", fontSize: "12px" }}>{program ? `${program.code ? `${program.code} · ` : ""}${program.name}` : <span style={{ color: "#94a3b8" }}>Not placed</span>}</td>
                      <td style={{ padding: "13px 14px", color: "#1d4ed8", fontSize: "12px", fontWeight: "800", whiteSpace: "nowrap" }}>{formatGpa(candidate.academicGpa?.cumulativeGpa, candidate.academicGpa?.hasUnassignedApprovedGrades)}</td>
                      <td style={{ padding: "13px 14px", color: "#334155", fontSize: "12px", whiteSpace: "nowrap" }}>{formatGpa(candidate.academicGpa?.semesterGpa, candidate.academicGpa?.hasUnassignedApprovedGrades)}</td>
                      <td style={{ padding: "13px 14px", minWidth: "210px" }}><span style={{ display: "inline-flex", padding: "5px 8px", borderRadius: "999px", background: progression.academicallyEligible ? "#dcfce7" : "#fef3c7", color: progression.academicallyEligible ? "#166534" : "#92400e", fontSize: "11px", fontWeight: "800" }}>{progression.academicallyEligible ? "Qualified" : "Needs review"}</span><span style={{ display: "block", marginTop: "4px", color: "#64748b", fontSize: "11px", lineHeight: 1.35 }}>{progression.status || getAcademicEligibilitySummary(progression)}</span></td>
                      <td style={{ padding: "13px 14px", textAlign: "right" }}><button type="button" onClick={() => selectStudent(candidate)} style={{ padding: "8px 11px", border: "1px solid #bfdbfe", borderRadius: "7px", background: selected ? "#2563eb" : "#ffffff", color: selected ? "#ffffff" : "#1d4ed8", fontSize: "12px", fontWeight: "800", cursor: "pointer", whiteSpace: "nowrap" }}>{selected ? "Selected" : "View"}</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {tablePagination.visibleItems.length === 0 && <div style={{ padding: "34px 20px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>No students match the selected search and filter.</div>}
          </div>
          <div style={{ borderTop: "1px solid #e2e8f0" }}><Pagination {...tablePagination} /></div>
        </section>
        {(selectedStudentId || loadingPlacement || placementError) && (
          <section style={{ marginTop: "20px", padding: "20px", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "14px", boxShadow: "0 6px 18px rgba(15,23,42,0.04)" }} aria-live="polite">
            <h2 style={{ margin: "0 0 14px", color: "#0f172a", fontSize: "18px" }}>Selected Student Academic Information</h2>
            {loadingPlacement && <p style={{ margin: 0, color: "#64748b" }}>Loading the selected student's academic information...</p>}
            {placementError && <p role="alert" style={{ margin: 0, color: "#991b1b" }}>{placementError}</p>}
            {!loadingPlacement && selectedPlacement && <AcademicPlacementDetails placement={selectedPlacement} academicGpa={selectedAcademicGpa} />}
            {selectedCandidate && (
              <section style={{ marginTop: "18px", padding: "16px", border: "1px solid #dbeafe", borderRadius: "10px", background: "#f8fbff" }}>
                <h3 style={{ margin: "0 0 8px", color: "#0f172a", fontSize: "16px" }}>Freshman department assignment</h3>
                <div style={{ color: "#475569", fontSize: "13px", lineHeight: 1.6 }}>
                  <strong>Eligibility:</strong> {getAcademicEligibilitySummary(selectedCandidate.progression || {})}<br />
                  <strong>Current status:</strong> {selectedCandidate.progression?.status || "—"}<br />
                  <strong>Assigned department:</strong> {selectedCandidate.progression?.allocatedDepartmentName || selectedCandidate.student?.departmentName || "Not assigned"}
                  {selectedCandidate.progression?.allocatedDepartmentId && (
                    <> · {Number(selectedCandidate.progression?.allocationRank) === 0 ? "Manual assignment" : `Preference rank ${selectedCandidate.progression?.allocationRank ?? "—"}`}</>
                  )}
                </div>
                {assignmentMessage && <div role="status" style={{ marginTop: "10px", color: "#166534", fontSize: "13px", fontWeight: "700" }}>{assignmentMessage}</div>}
                {assignmentError && <div role="alert" style={{ marginTop: "10px", color: "#991b1b", fontSize: "13px" }}>{assignmentError}</div>}
                {canManuallyAssign && selectedCandidate.progression?.academicallyEligible && !(
                  selectedCandidate.student?.programId || selectedPlacement?.academic?.programId
                ) && (
                  <form onSubmit={handleManualDepartmentSubmit} style={{ display: "flex", gap: "10px", alignItems: "end", flexWrap: "wrap", marginTop: "14px" }}>
                    <label style={{ color: "#334155", fontSize: "12px", fontWeight: "700", minWidth: "260px" }}>
                      Assign department manually
                      <select value={manualDepartmentId} onChange={(event) => setManualDepartmentId(event.target.value)} disabled={assigningDepartment || departments.length === 0} style={{ display: "block", width: "100%", marginTop: "5px", padding: "10px", border: "1px solid #cbd5e1", borderRadius: "8px", background: "#ffffff" }}>
                        <option value="">Choose an active department</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>{department.code ? `${department.code} - ` : ""}{department.name}</option>
                        ))}
                      </select>
                    </label>
                    <button type="submit" disabled={assigningDepartment || !manualDepartmentId || departments.length === 0} style={{ padding: "10px 15px", border: "none", borderRadius: "8px", background: assigningDepartment || !manualDepartmentId || departments.length === 0 ? "#94a3b8" : "#2563eb", color: "#ffffff", fontWeight: "700", cursor: assigningDepartment || !manualDepartmentId || departments.length === 0 ? "not-allowed" : "pointer" }}>
                      {assigningDepartment ? "Assigning..." : selectedCandidate.progression?.allocatedDepartmentId ? "Update Department" : "Assign Department"}
                    </button>
                    <span style={{ color: "#64748b", fontSize: "11px", flexBasis: "100%" }}>Manual assignment does not require ranked preferences or automatic allocation. Configured department capacity is enforced, and later automatic runs preserve manual assignments. Program and curriculum placement remain separate.</span>
                  </form>
                )}
                {canManuallyAssign && selectedCandidate.progression?.academicallyEligible && (
                  selectedCandidate.student?.programId || selectedPlacement?.academic?.programId
                ) && <p style={{ margin: "10px 0 0", color: "#64748b", fontSize: "12px" }}>This student already has a final program placement. Remove that placement before changing departments.</p>}
                {canManuallyAssign && !selectedCandidate.progression?.academicallyEligible && <p style={{ margin: "10px 0 0", color: "#92400e", fontSize: "12px" }}>Department assignment is available after the student meets the academic eligibility criteria.</p>}
              </section>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function AcademicPlacementDetails({ placement, academicGpa }) {
  const student = placement.student || {};
  const academic = placement.academic || {};
  const items = [
    ["Student ID", student.studentId],
    ["Email", student.email],
    ["Status", student.status],
    ["Cumulative GPA", formatGpa(academicGpa?.cumulativeGpa, academicGpa?.hasUnassignedApprovedGrades)],
    [academicGpa?.semesterTerm ? `${academicGpa.semesterTerm} GPA` : "Semester GPA", formatGpa(academicGpa?.semesterGpa, academicGpa?.hasUnassignedApprovedGrades)],
    ["Program", academic.program ? `${academic.program.code ? `${academic.program.code} · ` : ""}${academic.program.name}` : placement.student?.departmentProgram || academic.department?.program || "Not assigned"],
    ["Degree level", academic.degreeLevel || academic.program?.degreeLevel],
    ["Curriculum", academic.curriculum ? `${academic.curriculum.name}${academic.curriculum.version ? ` · Version ${academic.curriculum.version}` : ""}` : "Not assigned"],
    ["Department", academic.department?.name],
    ["College", academic.college?.name],
  ];
  return (
    <>
      <div style={{ marginBottom: "14px", color: "#334155", fontSize: "14px" }}>
        <strong style={{ color: "#0f172a" }}>{student.fullName || `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Selected student"}</strong>
        {student.enrollmentDate && <span> · Enrolled {String(student.enrollmentDate).slice(0, 10)}</span>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "10px" }}>
        {items.map(([label, value]) => (
          <div key={label} style={{ padding: "12px", border: "1px solid #e2e8f0", borderRadius: "9px", background: "#f8fafc" }}>
            <div style={{ color: "#64748b", fontSize: "11px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</div>
            <div style={{ marginTop: "5px", color: "#0f172a", fontSize: "13px", fontWeight: "600" }}>{value || "—"}</div>
          </div>
        ))}
      </div>
    </>
  );
}

function getAcademicEligibilitySummary(progression = {}) {
  if (progression.academicallyEligible) return "Qualified";

  const blockers = [];
  if (!progression.hasRequiredSemester) {
    blockers.push("no Year 1 Semester I enrollment found");
  }
  if (!progression.isComplete) {
    if (Number(progression.courseCount || 0) > 0) {
      blockers.push(`required Semester I courses/attempts are not all approved (${Number(progression.approvedCourseCount || 0)}/${Number(progression.courseCount)} course records approved)`);
    } else {
      blockers.push("no required Semester I course records found");
    }
  }
  if (!progression.meetsGpaMinimum) {
    if (progression.gpa === null || progression.gpa === undefined) {
      blockers.push("Semester GPA is not available");
    } else {
      blockers.push(`Semester GPA ${Number(progression.gpa).toFixed(2)} is below the ${Number(progression.minimumGpa).toFixed(2)} minimum`);
    }
  }
  if (!progression.withinFailedCourseLimit) {
    blockers.push(`${Number(progression.failedCourseCount || 0)} failed courses; maximum is 2`);
  }

  return blockers.length ? `Not qualified — ${blockers.join("; ")}` : progression.reason || "Not qualified";
}

function formatGpa(value, hasUnassignedApprovedGrades = false) {
  if (value === null || value === undefined || value === "") {
    return hasUnassignedApprovedGrades ? "Incomplete term data" : "No approved grades yet";
  }
  const gpa = Number(value);
  return Number.isFinite(gpa) ? gpa.toFixed(2) : "No approved grades yet";
}

function StudentAcademicPlacement() {
  const currentUser = getCurrentUser();

  const role = currentUser?.role || "";

  const isStudent =
    role === "STUDENT";

  const canManage = [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
  ].includes(role);
  const canManageCapacities = ["ADMIN", "REGISTRAR"].includes(role);

  const [myPlacement, setMyPlacement] =
    useState(null);

  const [myProgression, setMyProgression] =
    useState(null);

  const [preferenceDraft, setPreferenceDraft] =
    useState([]);

  const [students, setStudents] =
    useState([]);

  const [programs, setPrograms] =
    useState([]);

  const [curricula, setCurricula] =
    useState([]);

  const preferenceDepartments = useMemo(() => {
    const byId = new Map();
    for (const program of programs) {
      const departmentId = Number(program.departmentId || program.department?.id);
      if (!Number.isInteger(departmentId) || departmentId <= 0) continue;
      if (!byId.has(departmentId)) {
        byId.set(departmentId, {
          id: departmentId,
          name: program.department?.name || `Department ${departmentId}`,
          code: program.department?.code || "",
        });
      }
    }
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [programs]);

  const [selectedStudentId, setSelectedStudentId] =
    useState("");

  const [selectedStudent, setSelectedStudent] =
    useState(null);

  const [selectedProgression, setSelectedProgression] =
    useState(null);

  const [progressionCandidates, setProgressionCandidates] =
    useState([]);

  const [capacitySummary, setCapacitySummary] =
    useState({ academicYear: "", academicYears: [], departments: [] });

  const [selectedAcademicYear, setSelectedAcademicYear] =
    useState("");

  const [capacityDrafts, setCapacityDrafts] =
    useState({});

  const [savingCapacity, setSavingCapacity] =
    useState("");

  const [allocating, setAllocating] =
    useState(false);

  const [allocationSummary, setAllocationSummary] =
    useState(null);

  const [selectedProgramId, setSelectedProgramId] =
    useState("");

  const [selectedCurriculumId, setSelectedCurriculumId] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [loadingStudents, setLoadingStudents] =
    useState(false);

  const [loadingCurricula, setLoadingCurricula] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [savingPreferences, setSavingPreferences] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");

  /*
  |--------------------------------------------------------------------------
  | Initial load
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    initialize();
  }, []);

  async function initialize() {
    try {
      setLoading(true);
      clearMessages();

      const programData = isStudent || canManage
        ? await getAvailablePrograms()
        : { programs: [] };

      setPrograms(
        programData.programs || []
      );

      if (isStudent) {
        const [placement, progressionData] =
          await Promise.all([
            getMyAcademicPlacement(),
            getMyStudentAcademicProgression(),
          ]);

        setMyPlacement(placement);
        setMyProgression(progressionData);
        setPreferenceDraft(
          (progressionData?.progression?.preferences || [])
            .slice()
            .sort((a, b) => Number(a.rank || 0) - Number(b.rank || 0))
            .map((preference) => Number(preference.departmentId))
            .filter((departmentId) => Number.isFinite(departmentId))
        );
      } else if (canManage) {
        await loadProgressionCandidates();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Load students
  |--------------------------------------------------------------------------
  */

  async function loadStudents() {
    try {
      setLoadingStudents(true);

      const data =
        await getAllStudentAcademicPlacements();

      setStudents(
        data.students || []
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingStudents(false);
    }
  }

  async function loadProgressionCandidates() {
    try {
      const data =
        await getStudentAcademicProgressions();

      const candidates = data.candidates || [];
      setProgressionCandidates(candidates);
      if (selectedStudentId) {
        const selectedCandidate = candidates.find(
          (candidate) => String(candidate.student?.id) === String(selectedStudentId)
        );
        if (selectedCandidate) {
          setSelectedProgression(selectedCandidate.progression || null);
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleManualDepartmentAssignment(studentId, departmentId) {
    const result = await assignStudentAcademicDepartment(studentId, departmentId);
    await loadProgressionCandidates();
    return result;
  }

  async function loadCapacitySummary(academicYear = selectedAcademicYear) {
    try {
      const data = await getStudentAcademicCapacities(academicYear || undefined);
      const years = data.academicYears || [];
      const year = data.academicYear || academicYear || years.at(-1) || "";
      setCapacitySummary({ ...data, academicYear: year, academicYears: years });
      setSelectedAcademicYear(year);
      setCapacityDrafts((data.departments || []).reduce((drafts, department) => {
        drafts[department.id] = department.capacity === null || department.capacity === undefined ? "" : String(department.capacity);
        return drafts;
      }, {}));
      return data;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }

  async function handleAcademicYearChange(academicYear) {
    clearMessages();
    setAllocationSummary(null);
    setSelectedAcademicYear(academicYear);
    if (!academicYear) {
      setCapacitySummary({ academicYear: "", academicYears: capacitySummary.academicYears || [], departments: [] });
      setCapacityDrafts({});
      return;
    }
    try {
      await loadCapacitySummary(academicYear);
      await loadProgressionCandidates();
    } catch {
      // The request helper has already populated the existing error banner.
    }
  }

  function handleCapacityDraftChange(departmentId, value) {
    if (value === "" || /^\d+$/.test(value)) {
      setCapacityDrafts((current) => ({ ...current, [departmentId]: value }));
    }
  }

  async function handleSaveCapacity(department) {
    const value = capacityDrafts[department.id];
    if (value === "" || !/^\d+$/.test(String(value))) {
      setError("Capacity must be a whole number of zero or more.");
      return;
    }
    if (!selectedAcademicYear) {
      setError("Select a cohort academic year before saving capacity.");
      return;
    }
    try {
      setSavingCapacity(String(department.id));
      clearMessages();
      const result = await updateStudentAcademicCapacity(department.id, selectedAcademicYear, Number(value));
      const summary = result.capacitySummary || result;
      setCapacitySummary(summary);
      setCapacityDrafts((summary.departments || []).reduce((drafts, item) => {
        drafts[item.id] = item.capacity === null || item.capacity === undefined ? "" : String(item.capacity);
        return drafts;
      }, {}));
      await Promise.all([loadProgressionCandidates(), loadStudents()]);
      setMessage(`Capacity saved for ${department.name}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingCapacity("");
    }
  }

  async function handleRunAllocation() {
    if (!selectedAcademicYear) {
      setError("Select a cohort academic year before running allocation.");
      return;
    }
    try {
      setAllocating(true);
      clearMessages();
      const result = await allocateStudentAcademicDepartments(selectedAcademicYear);
      setAllocationSummary(result);
      if (result.capacitySummary) {
        setCapacitySummary(result.capacitySummary);
        setCapacityDrafts((result.capacitySummary.departments || []).reduce((drafts, department) => {
          drafts[department.id] = department.capacity === null || department.capacity === undefined ? "" : String(department.capacity);
          return drafts;
        }, {}));
      }
      await Promise.all([loadProgressionCandidates(), loadStudents()]);
      setMessage(`Capacity allocation complete: ${result.allocatedCount ?? 0} allocated, ${result.waitlistedCount ?? 0} waitlisted.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAllocating(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Messages
  |--------------------------------------------------------------------------
  */

  function clearMessages() {
    setError("");
    setMessage("");
  }

  /*
  |--------------------------------------------------------------------------
  | Select student
  |--------------------------------------------------------------------------
  */

  async function handleStudentSelect(
    studentId
  ) {
    try {
      clearMessages();

      if (!studentId) {
        setSelectedStudent(null);
        setSelectedProgression(null);
        setSelectedStudentId("");
        setCurricula([]);
        setSelectedProgramId("");
        setSelectedCurriculumId("");
        return;
      }

      setSelectedStudentId(
        String(studentId)
      );

      const result =
        await getStudentAcademicPlacement(
          studentId
        );

      setSelectedStudent(result);

      const candidate = progressionCandidates.find(
        (item) => String(item.student?.id) === String(studentId)
      );
      const progression = candidate?.progression || null;
      setSelectedProgression(progression);

      const currentProgramId =
        result?.academic?.programId;

      const currentCurriculumId =
        result?.academic?.curriculumId;

      setSelectedProgramId(
        currentProgramId
          ? String(currentProgramId)
          : ""
      );

      setSelectedCurriculumId(
        currentCurriculumId
          ? String(currentCurriculumId)
          : ""
      );

      if (currentProgramId) {
        await loadCurricula(
          currentProgramId,
          currentCurriculumId
        );
      } else {
        setCurricula([]);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Load curricula
  |--------------------------------------------------------------------------
  */

  async function loadCurricula(
    programId,
    selectedCurriculumId = null
  ) {
    if (!programId) {
      setCurricula([]);
      return;
    }

    try {
      setLoadingCurricula(true);

      const data =
        await getProgramCurricula(
          programId
        );

      const list =
        data.curricula || [];

      setCurricula(list);

      if (
        selectedCurriculumId &&
        list.some(
          (curriculum) =>
            Number(curriculum.id) ===
            Number(
              selectedCurriculumId
            )
        )
      ) {
        setSelectedCurriculumId(
          String(
            selectedCurriculumId
          )
        );
      } else {
        setSelectedCurriculumId("");
      }
    } catch (err) {
      setError(err.message);
      setCurricula([]);
    } finally {
      setLoadingCurricula(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Program changed
  |--------------------------------------------------------------------------
  */

  async function handleProgramChange(
    value
  ) {
    clearMessages();

    setSelectedProgramId(value);
    setSelectedCurriculumId("");
    setCurricula([]);

    if (value) {
      await loadCurricula(value);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Assign placement
  |--------------------------------------------------------------------------
  */

  async function handleSavePlacement(
    event
  ) {
    event.preventDefault();

    if (!selectedStudentId) {
      setError(
        "Please select a student."
      );
      return;
    }

    if (!canFinalizePlacement) {
      setError("Run capacity allocation and allocate the student before final placement.");
      return;
    }

    if (!selectedProgramId) {
      setError(
        "Please select a program."
      );
      return;
    }

    if (!selectedCurriculumId) {
      setError(
        "Please select a curriculum."
      );
      return;
    }

    try {
      setSaving(true);
      clearMessages();

      const result =
        await assignStudentAcademicPlacement(
          selectedStudentId,
          {
            programId:
              Number(
                selectedProgramId
              ),

            curriculumId:
              Number(
                selectedCurriculumId
              ),
          }
        );

      setMessage(
        result.message ||
          "Academic placement updated successfully."
      );

      setSelectedStudent(
        result.data
      );

      /*
      |--------------------------------------------------------------------------
      | Refresh student list
      |--------------------------------------------------------------------------
      */

      await loadStudents();

      /*
      |--------------------------------------------------------------------------
      | Refresh selected student
      |--------------------------------------------------------------------------
      */

      const refreshed =
        await getStudentAcademicPlacement(
          selectedStudentId
        );

      setSelectedStudent(
        refreshed
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Remove placement
  |--------------------------------------------------------------------------
  */

  async function handleRemovePlacement() {
    if (!selectedStudentId) {
      setError(
        "Please select a student."
      );
      return;
    }

    const confirmed =
      window.confirm(
        "Remove this student's program and curriculum placement?"
      );

    if (!confirmed) {
      return;
    }

    try {
      setSaving(true);
      clearMessages();

      const result =
        await removeStudentAcademicPlacement(
          selectedStudentId
        );

      setMessage(
        result.message ||
          "Academic placement removed successfully."
      );

      setSelectedProgramId("");
      setSelectedCurriculumId("");
      setCurricula([]);

      const refreshed =
        await getStudentAcademicPlacement(
          selectedStudentId
        );

      setSelectedStudent(
        refreshed
      );

      await loadStudents();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Student search
  |--------------------------------------------------------------------------
  */

  const filteredStudents =
    useMemo(() => {
      const searchValue =
        search
          .trim()
          .toLowerCase();

      if (!searchValue) {
        return students;
      }

      return students.filter(
        (item) => {
          const student =
            item.student || {};

          const academic =
            item.academic || {};

          const program =
            academic.program || {};

          const text = [
            student.studentId,
            student.firstName,
            student.lastName,
            student.fullName,
            student.email,
            program.code,
            program.name,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          return text.includes(
            searchValue
          );
        }
      );
    }, [students, search]);

  async function handleSavePreferences(event) {
    event.preventDefault();

    try {
      setSavingPreferences(true);
      clearMessages();

      const result =
        await updateMyStudentAcademicPreferences(
          preferenceDraft
        );

      setMyProgression({
        progression: result.progression,
      });
      setPreferenceDraft(
        (result.progression?.preferences || [])
          .slice()
          .sort((a, b) => Number(a.rank || 0) - Number(b.rank || 0))
          .map((preference) => Number(preference.departmentId))
      );
      setMessage(
        result.message ||
          "Program preferences saved successfully."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPreferences(false);
    }
  }

  function handleAddPreference(programId) {
    if (!programId) {
      return;
    }

    const id = Number(programId);
    if (!preferenceDraft.includes(id)) {
      setPreferenceDraft((current) => [...current, id]);
    }
  }

  function handleRemovePreference(programId) {
    setPreferenceDraft((current) =>
      current.filter((id) => Number(id) !== Number(programId))
    );
  }

  function movePreference(index, direction) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= preferenceDraft.length) {
      return;
    }

    setPreferenceDraft((current) => {
      const next = current.slice();
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Selected data
  |--------------------------------------------------------------------------
  */

  const selectedAcademic =
    selectedStudent?.academic || {};

  const selectedStudentInfo =
    selectedStudent?.student || {};

  const studentProgression =
    myProgression?.progression || {};

  const staffProgression =
    selectedProgression || {};

  const placementDepartmentId = staffProgression.allocatedDepartmentId;

  const placementPrograms = useMemo(() => {
    if (!placementDepartmentId) return [];
    return programs.filter((program) => Number(program.departmentId || program.department?.id) === Number(placementDepartmentId));
  }, [programs, placementDepartmentId]);

  const canFinalizePlacement = staffProgression.status === "ALLOCATED_TO_DEPARTMENT" || staffProgression.status === "PLACED";

  const rankedCandidates =
    useMemo(() => progressionCandidates.filter((candidate) =>
      !selectedAcademicYear || String(candidate.progression?.cohortAcademicYear || "") === String(selectedAcademicYear)
    ), [progressionCandidates, selectedAcademicYear]);

  /*
  |--------------------------------------------------------------------------
  | Loading screen
  |--------------------------------------------------------------------------
  */

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          padding: "50px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#475569",
          background: "#f8fafc",
        }}
      >
        Loading academic placement...
      </div>
    );
  }

  if (canManage) {
    return (
      <RegistrarAcademicLists
        candidates={progressionCandidates}
        departments={preferenceDepartments}
        canManuallyAssign={canManageCapacities}
        onManualAssign={handleManualDepartmentAssignment}
        error={error}
      />
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Main
  |--------------------------------------------------------------------------
  */

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8fafc",
        padding: "30px",
        boxSizing: "border-box",
      }}
    >
      {/* =====================================================
          HEADER
      ====================================================== */}

      <div
        style={{
          maxWidth: "1400px",
          margin: "0 auto",
        }}
      >
        <div
          style={{
            marginBottom: "25px",
          }}
        >
          <div
            style={{
              fontSize: "12px",
              fontWeight: "800",
              color: "#2563eb",
              letterSpacing: "1px",
              textTransform:
                "uppercase",
            }}
          >
            Academic Management
          </div>

          <h1
            style={{
              margin:
                "7px 0 8px",
              fontSize: "34px",
              color: "#0f172a",
            }}
          >
            Student Academic Placement
          </h1>

          <p
            style={{
              margin: 0,
              color: "#64748b",
              lineHeight: "1.6",
            }}
          >
            Manage the academic relationship between
            students, programs and curricula.
          </p>
        </div>

        {/* ===================================================
            MESSAGES
        ==================================================== */}

        {error && (
          <div
            style={{
              marginBottom: "16px",
              padding: "14px 16px",
              borderRadius: "10px",
              border:
                "1px solid #fecaca",
              background: "#fef2f2",
              color: "#991b1b",
              fontSize: "14px",
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            style={{
              marginBottom: "16px",
              padding: "14px 16px",
              borderRadius: "10px",
              border:
                "1px solid #bbf7d0",
              background: "#f0fdf4",
              color: "#166534",
              fontSize: "14px",
            }}
          >
            {message}
          </div>
        )}

        {/* ===================================================
            STUDENT VIEW
        ==================================================== */}

        {isStudent && (
          <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "minmax(0, 1fr) 330px",
              gap: "20px",
            }}
          >
            {/* Placement card */}

            <section
              style={{
                background: "#ffffff",
                border:
                  "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "25px",
                boxShadow:
                  "0 8px 25px rgba(15,23,42,0.04)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems:
                    "center",
                  justifyContent:
                    "space-between",
                  gap: "20px",
                  marginBottom:
                    "25px",
                  flexWrap:
                    "wrap",
                }}
              >
                <div>
                  <h2
                    style={{
                      margin:
                        "0 0 5px",
                      fontSize: "22px",
                    }}
                  >
                    My Academic Placement
                  </h2>

                  <p
                    style={{
                      margin: 0,
                      color:
                        "#64748b",
                    }}
                  >
                    Your current academic
                    program and curriculum
                  </p>
                </div>

                <div
                  style={{
                    padding:
                      "8px 12px",
                    borderRadius:
                      "999px",
                    background:
                      selectedAcademic
                        .program
                        ? "#dcfce7"
                        : "#fef3c7",
                    color:
                      selectedAcademic
                        .program
                        ? "#166534"
                        : "#92400e",
                    fontWeight:
                      "700",
                    fontSize:
                      "12px",
                  }}
                >
                  {selectedAcademic.program
                    ? "PLACED"
                    : "NOT YET PLACED"}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(2, minmax(0, 1fr))",
                  gap: "15px",
                }}
              >
                <AcademicCard
                  label="Student ID"
                  value={
                    myPlacement?.student
                      ?.studentId ||
                    "—"
                  }
                />

                <AcademicCard
                  label="Student Name"
                  value={
                    myPlacement?.student
                      ?.fullName ||
                    "—"
                  }
                />

                <AcademicCard
                  label="College"
                  value={
                    selectedAcademic
                      .college
                      ?.name ||
                    "Not assigned"
                  }
                  code={
                    selectedAcademic
                      .college
                      ?.code
                  }
                />

                <AcademicCard
                  label="Department"
                  value={
                    selectedAcademic
                      .department
                      ?.name ||
                    "Not assigned"
                  }
                  code={
                    selectedAcademic
                      .department
                      ?.code
                  }
                />

                <AcademicCard
                  label="Program"
                  value={
                    selectedAcademic
                      .program
                      ?.name ||
                    "Not assigned"
                  }
                  code={
                    selectedAcademic
                      .program
                      ?.code
                  }
                />

                <AcademicCard
                  label="Curriculum"
                  value={
                    selectedAcademic
                      .curriculum
                      ?.name ||
                    "Not assigned"
                  }
                  code={
                    selectedAcademic
                      .curriculum
                      ?.version
                      ? `Version ${selectedAcademic.curriculum.version}`
                      : undefined
                  }
                />
              </div>
            </section>

            {/* Summary */}

            <section
              style={{
                background:
                  "linear-gradient(145deg, #0f172a, #1e3a8a)",
                borderRadius: "16px",
                padding: "25px",
                color: "#ffffff",
                minHeight: "240px",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  color: "#bfdbfe",
                  fontWeight: "800",
                  letterSpacing:
                    "1px",
                }}
              >
                ACADEMIC SUMMARY
              </div>

              <div
                style={{
                  marginTop: "25px",
                }}
              >
                <SummaryRow
                  label="Degree"
                  value={
                    selectedAcademic
                      .program
                      ?.degreeLevel ||
                    "—"
                  }
                />

                <SummaryRow
                  label="Duration"
                  value={
                    selectedAcademic
                      .program
                      ?.durationYears
                      ? `${selectedAcademic.program.durationYears} years`
                      : "—"
                  }
                />

                <SummaryRow
                  label="Curriculum Credits"
                  value={
                    selectedAcademic
                      .curriculum
                      ?.totalCredits !==
                    undefined
                      ? selectedAcademic
                          .curriculum
                          .totalCredits
                      : "—"
                  }
                />

                <SummaryRow
                  label="Minimum Graduation"
                  value={
                    selectedAcademic
                      .curriculum
                      ?.minimumGraduationCredits !==
                    undefined
                      ? selectedAcademic
                          .curriculum
                          .minimumGraduationCredits
                      : "—"
                  }
                />

                <SummaryRow
                  label="Status"
                  value={
                    selectedAcademic
                      .curriculum
                      ?.status ||
                    "—"
                  }
                />
              </div>
            </section>
          </div>

          <section
            style={{
              marginTop: "20px",
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              padding: "25px",
              boxShadow: "0 8px 25px rgba(15,23,42,0.04)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "16px",
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={{ color: "#2563eb", fontSize: "12px", fontWeight: "800", letterSpacing: "0.8px" }}>
                  FRESHMAN PROGRESSION
                </div>
                <h2 style={{ margin: "6px 0 5px", fontSize: "22px" }}>
                  Progression & program preferences
                </h2>
                <p style={{ margin: 0, color: "#64748b" }}>
                  Review your completion checks and rank active programs for placement.
                </p>
              </div>
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: "999px",
                  background: studentProgression.eligible ? "#dcfce7" : "#fef3c7",
                  color: studentProgression.eligible ? "#166534" : "#92400e",
                  fontSize: "12px",
                  fontWeight: "800",
                }}
              >
                {studentProgression.status || (studentProgression.eligible ? "ELIGIBLE" : "IN PROGRESS")}
              </div>
            </div>

            {studentProgression.reason && (
              <div style={{ marginTop: "16px", padding: "12px 14px", borderRadius: "10px", background: "#f8fafc", color: "#475569", fontSize: "13px" }}>
                {studentProgression.reason}
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                gap: "10px",
                marginTop: "18px",
              }}
            >
              <ProgressMetric label="Freshman GPA" value={studentProgression.gpa ?? "—"} detail={`Threshold: ${studentProgression.minimumGpa ?? "—"}`} />
              <ProgressMetric label="Approved courses" value={`${studentProgression.passedCourseCount ?? 0} / ${studentProgression.courseCount ?? 0}`} detail="Passed / approved" />
              <ProgressMetric label="F courses" value={studentProgression.failedCourseCount ?? studentProgression.failedCourses?.length ?? 0} detail="Failed courses" />
              <ProgressMetric label="Completion" value={studentProgression.isComplete ? "Complete" : "In progress"} detail="Freshman checks" />
            </div>

            {(studentProgression.allocatedDepartmentName || studentProgression.allocationRunAt || studentProgression.status === "WAITLISTED_FOR_DEPARTMENT") && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px", marginTop: "12px" }}>
                <ProgressMetric label="Department allocation" value={studentProgression.allocatedDepartmentName || (studentProgression.status === "WAITLISTED_FOR_DEPARTMENT" ? "Waitlisted" : "—")} detail={studentProgression.allocatedDepartmentId ? `ID ${studentProgression.allocatedDepartmentId}` : "Assigned / waitlisted department"} />
                <ProgressMetric label="Allocation rank" value={studentProgression.allocationRank ?? "—"} detail="Preference rank" />
                <ProgressMetric label="Allocation status" value={studentProgression.status || "—"} detail={studentProgression.allocationRunAt ? `Run ${new Date(studentProgression.allocationRunAt).toLocaleString()}` : "Capacity allocation"} />
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: "16px",
                marginTop: "20px",
              }}
            >
              <CourseSummary
                title="F-course list"
                empty="No failed courses reported."
                courses={studentProgression.failedCourses || []}
              />
              <CourseSummary
                title="Repeat / retake requirements"
                empty="No outstanding retakes reported."
                courses={studentProgression.outstandingRetakeCourses || []}
              />
            </div>

            <form onSubmit={handleSavePreferences} style={{ marginTop: "24px", paddingTop: "20px", borderTop: "1px solid #e2e8f0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "18px" }}>Ranked active department preferences</h3>
                  <p style={{ margin: "5px 0 0", color: "#64748b", fontSize: "13px" }}>Add, remove, or reorder departments before saving.</p>
                </div>
                <select
                  value=""
                  onChange={(event) => handleAddPreference(event.target.value)}
                  style={{ padding: "10px 12px", border: "1px solid #cbd5e1", borderRadius: "8px", background: "#ffffff", minWidth: "230px" }}
                >
                  <option value="">Add active department...</option>
                  {preferenceDepartments.filter((department) => !preferenceDraft.includes(Number(department.id))).map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.code ? `${department.code} - ` : ""}{department.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginTop: "14px", display: "grid", gap: "8px" }}>
                {preferenceDraft.map((programId, index) => {
                  const department = preferenceDepartments.find((item) => Number(item.id) === Number(programId));
                  return (
                    <div key={programId} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", border: "1px solid #dbeafe", borderRadius: "9px", background: "#eff6ff" }}>
                      <strong style={{ width: "28px", color: "#1d4ed8" }}>{index + 1}</strong>
                      <span style={{ flex: 1, fontWeight: "700", color: "#1e293b" }}>{department ? `${department.code ? `${department.code} - ` : ""}${department.name}` : `Department ${programId}`}</span>
                      <button type="button" onClick={() => movePreference(index, -1)} disabled={index === 0} style={iconButtonStyle(index === 0)}>↑</button>
                      <button type="button" onClick={() => movePreference(index, 1)} disabled={index === preferenceDraft.length - 1} style={iconButtonStyle(index === preferenceDraft.length - 1)}>↓</button>
                      <button type="button" onClick={() => handleRemovePreference(programId)} style={{ ...iconButtonStyle(false), color: "#b91c1c", borderColor: "#fecaca" }}>Remove</button>
                    </div>
                  );
                })}
                {preferenceDraft.length === 0 && (
                  <div style={{ padding: "16px", border: "1px dashed #cbd5e1", borderRadius: "9px", color: "#64748b", fontSize: "13px" }}>No department preferences added yet.</div>
                )}
              </div>

              <button type="submit" disabled={savingPreferences} style={{ marginTop: "14px", padding: "11px 18px", border: "none", borderRadius: "8px", background: savingPreferences ? "#94a3b8" : "#2563eb", color: "#ffffff", fontWeight: "700", cursor: savingPreferences ? "not-allowed" : "pointer" }}>
                {savingPreferences ? "Saving preferences..." : "Save preferences"}
              </button>
            </form>
          </section>
          </>
        )}

        {/* ===================================================
            STAFF VIEW
        ==================================================== */}

        {canManage && (
          <>
          {canManageCapacities && <section style={{ marginBottom: "20px", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "16px", padding: "22px", boxShadow: "0 8px 25px rgba(15,23,42,0.04)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap" }}>
              <div>
                <div style={{ color: "#2563eb", fontSize: "11px", fontWeight: "800", letterSpacing: "0.7px" }}>DEPARTMENT CAPACITY ALLOCATION</div>
                <h2 style={{ margin: "6px 0 4px", fontSize: "20px" }}>Freshman cohort capacities</h2>
                <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>Configure seats by cohort, then run the server-ranked allocation.</p>
              </div>
              <div style={{ display: "flex", alignItems: "end", gap: "10px", flexWrap: "wrap" }}>
                <label style={{ color: "#334155", fontSize: "12px", fontWeight: "700" }}>Cohort academic year<select value={selectedAcademicYear} onChange={(event) => handleAcademicYearChange(event.target.value)} disabled={(capacitySummary.academicYears || []).length === 0} style={{ display: "block", marginTop: "5px", minWidth: "180px", padding: "9px 10px", border: "1px solid #cbd5e1", borderRadius: "8px", background: "#ffffff" }}><option value="">{(capacitySummary.academicYears || []).length ? "Select cohort" : "No cohorts available"}</option>{(capacitySummary.academicYears || []).map((year) => <option key={year} value={year}>{year}</option>)}</select></label>
                <button type="button" onClick={handleRunAllocation} disabled={!selectedAcademicYear || allocating} style={{ padding: "10px 15px", border: "none", borderRadius: "8px", background: !selectedAcademicYear || allocating ? "#94a3b8" : "#2563eb", color: "#ffffff", fontWeight: "700", cursor: !selectedAcademicYear || allocating ? "not-allowed" : "pointer" }}>{allocating ? "Allocating..." : "Run capacity allocation"}</button>
              </div>
            </div>
            {allocationSummary && <div style={{ marginTop: "14px", display: "flex", gap: "14px", flexWrap: "wrap", color: "#334155", fontSize: "12px" }}><strong>{allocationSummary.eligibleCount ?? 0} eligible</strong><strong style={{ color: "#166534" }}>{allocationSummary.allocatedCount ?? 0} allocated</strong><strong style={{ color: "#92400e" }}>{allocationSummary.waitlistedCount ?? 0} waitlisted</strong></div>}
            {!selectedAcademicYear ? <div style={{ marginTop: "16px", padding: "14px", border: "1px dashed #cbd5e1", borderRadius: "9px", color: "#64748b", fontSize: "13px" }}>{(capacitySummary.academicYears || []).length ? "Select a cohort to configure department capacities." : "No Freshman cohorts are available for capacity configuration."}</div> : (capacitySummary.departments || []).length === 0 ? <div style={{ marginTop: "16px", padding: "14px", border: "1px dashed #cbd5e1", borderRadius: "9px", color: "#64748b", fontSize: "13px" }}>No active departments with programs are available for this cohort.</div> : <div style={{ marginTop: "16px", display: "grid", gap: "10px" }}>{capacitySummary.departments.map((department) => <div key={department.id} style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1fr) 130px minmax(160px, 0.8fr) minmax(220px, 1.4fr) auto", alignItems: "center", gap: "12px", padding: "12px", border: "1px solid #e2e8f0", borderRadius: "10px", background: "#f8fafc" }}><div><strong style={{ display: "block", color: "#1e293b" }}>{department.code ? `${department.code} - ` : ""}{department.name}</strong><span style={{ color: "#64748b", fontSize: "11px" }}>{department.configured ? "Configured" : "Not configured"}</span></div><label style={{ color: "#334155", fontSize: "11px", fontWeight: "700" }}>Capacity<input type="number" min="0" step="1" value={capacityDrafts[department.id] ?? ""} onChange={(event) => handleCapacityDraftChange(department.id, event.target.value)} style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: "4px", padding: "8px 9px", border: "1px solid #cbd5e1", borderRadius: "7px", background: "#ffffff" }} /></label><div style={{ fontSize: "12px", color: "#475569" }}><div><strong>{department.allocatedCount ?? 0}</strong> allocated</div><div><strong>{department.remainingSeats === null ? "—" : department.remainingSeats}</strong> remaining</div></div><div style={{ color: "#64748b", fontSize: "11px" }}><strong style={{ display: "block", color: "#334155", marginBottom: "3px" }}>Programs</strong>{(department.programs || []).map((program) => `${program.code ? `${program.code} - ` : ""}${program.name}`).join(", ") || "No active programs"}</div><button type="button" onClick={() => handleSaveCapacity(department)} disabled={savingCapacity === String(department.id)} style={{ padding: "9px 12px", border: "1px solid #bfdbfe", borderRadius: "7px", background: savingCapacity === String(department.id) ? "#e2e8f0" : "#ffffff", color: "#1d4ed8", fontWeight: "700", cursor: savingCapacity === String(department.id) ? "not-allowed" : "pointer" }}>{savingCapacity === String(department.id) ? "Saving..." : "Save Capacity"}</button></div>)}</div>}
          </section>}
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "360px minmax(0, 1fr)",
              gap: "20px",
              alignItems: "start",
            }}
          >
            {/* ===============================================
                STUDENT LIST
            ================================================ */}

            <section
              style={{
                background:
                  "#ffffff",
                border:
                  "1px solid #e2e8f0",
                borderRadius:
                  "16px",
                overflow:
                  "hidden",
                boxShadow:
                  "0 8px 25px rgba(15,23,42,0.04)",
              }}
            >
              <div
                style={{
                  padding:
                    "20px",
                  borderBottom:
                    "1px solid #e2e8f0",
                }}
              >
                <div
                  style={{
                    display:
                      "flex",
                    justifyContent:
                      "space-between",
                    alignItems:
                      "center",
                  }}
                >
                  <div>
                    <h2
                      style={{
                        margin: 0,
                        fontSize:
                          "18px",
                      }}
                    >
                      Students
                    </h2>

                    <small
                      style={{
                        color:
                          "#64748b",
                      }}
                    >
                      {
                        filteredStudents.length
                      }{" "}
                      students
                    </small>
                  </div>

                  {loadingStudents && (
                    <small>
                      Loading...
                    </small>
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Search student..."
                  value={
                    search
                  }
                  onChange={(
                    event
                  ) =>
                    setSearch(
                      event
                        .target
                        .value
                    )
                  }
                  style={{
                    width:
                      "100%",
                    marginTop:
                      "15px",
                    padding:
                      "10px 12px",
                    border:
                      "1px solid #cbd5e1",
                    borderRadius:
                      "8px",
                    boxSizing:
                      "border-box",
                    outline:
                      "none",
                  }}
                />
              </div>

              <div
                style={{
                  maxHeight:
                    "650px",
                  overflowY:
                    "auto",
                }}
              >
                {filteredStudents.map(
                  (item) => {
                    const student =
                      item.student ||
                      {};

                    const academic =
                      item.academic ||
                      {};

                    const program =
                      academic.program ||
                      {};

                    const active =
                      String(
                        selectedStudentId
                      ) ===
                      String(
                        student.id
                      );

                    return (
                      <button
                        type="button"
                        key={
                          student.id
                        }
                        onClick={() =>
                          handleStudentSelect(
                            student.id
                          )
                        }
                        style={{
                          width:
                            "100%",
                          display:
                            "block",
                          textAlign:
                            "left",
                          border:
                            "none",
                          borderBottom:
                            "1px solid #f1f5f9",
                          background:
                            active
                              ? "#eff6ff"
                              : "#ffffff",
                          padding:
                            "15px 18px",
                          cursor:
                            "pointer",
                        }}
                      >
                        <div
                          style={{
                            display:
                              "flex",
                            justifyContent:
                              "space-between",
                            gap:
                              "10px",
                          }}
                        >
                          <strong>
                            {student.fullName ||
                              `${student.firstName || ""} ${student.lastName || ""}`}
                          </strong>

                          <span
                            style={{
                              fontSize:
                                "11px",
                              color:
                                "#2563eb",
                              fontWeight:
                                "700",
                            }}
                          >
                            {
                              student.studentId
                            }
                          </span>
                        </div>

                        <div
                          style={{
                            marginTop:
                              "5px",
                            color:
                              "#64748b",
                            fontSize:
                              "12px",
                          }}
                        >
                          {program.name ||
                            "Academic placement not assigned"}
                        </div>
                      </button>
                    );
                  }
                )}

                {filteredStudents.length ===
                  0 && (
                  <div
                    style={{
                      padding:
                        "30px 20px",
                      textAlign:
                        "center",
                      color:
                        "#64748b",
                    }}
                  >
                    No students found.
                  </div>
                )}
              </div>

              <div style={{ padding: "18px 20px", borderTop: "1px solid #e2e8f0", background: "#f8fafc" }}>
                <div style={{ fontSize: "11px", color: "#2563eb", fontWeight: "800", letterSpacing: "0.7px" }}>
                  PLACEMENT CANDIDATES
                </div>
                <h3 style={{ margin: "5px 0 3px", fontSize: "16px" }}>Ranked progression</h3>
                <p style={{ margin: 0, color: "#64748b", fontSize: "12px" }}>Eligible students are ranked by approved Freshman GPA.</p>
                <div style={{ marginTop: "12px", display: "grid", gap: "7px" }}>
                  {rankedCandidates.slice(0, 8).map((candidate, index) => {
                    const candidateStudent = candidate.student || {};
                    const candidateProgression = candidate.progression || {};
                    const score = candidateProgression.gpa;
                    return (
                      <button key={candidateStudent.id} type="button" onClick={() => handleStudentSelect(candidateStudent.id)} style={{ display: "flex", alignItems: "center", gap: "8px", textAlign: "left", border: "1px solid #e2e8f0", borderRadius: "8px", background: "#ffffff", padding: "9px 10px", cursor: "pointer" }}>
                        <strong style={{ color: "#1d4ed8", minWidth: "18px" }}>{index + 1}</strong>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: "700", color: "#1e293b", fontSize: "12px" }}>{candidateStudent.fullName || candidateStudent.studentId || "Student"}</span>
                          <span style={{ display: "block", color: candidateProgression.eligible ? "#166534" : "#92400e", fontSize: "11px" }}>{candidateProgression.status || (candidateProgression.eligible ? "Eligible" : "Pending")}{candidateProgression.allocatedDepartmentName ? ` · ${candidateProgression.allocatedDepartmentName}` : ""}</span>
                        </span>
                        <span style={{ textAlign: "right", fontSize: "11px" }}>
                          <strong style={{ display: "block", fontWeight: "800", color: "#0f172a", fontSize: "12px" }}>{score === undefined || score === null ? "GPA —" : `GPA ${Number(score).toFixed(2)}`}</strong>
                          <span style={{ color: "#64748b" }}>{candidateProgression.allocationRank ? `Rank ${candidateProgression.allocationRank}` : ""}</span>
                        </span>
                      </button>
                    );
                  })}
                  {rankedCandidates.length === 0 && <div style={{ color: "#64748b", fontSize: "12px" }}>No progression candidates returned.</div>}
                </div>
              </div>
            </section>

            {/* ===============================================
                MANAGEMENT PANEL
            ================================================ */}

            <section
              style={{
                background:
                  "#ffffff",
                border:
                  "1px solid #e2e8f0",
                borderRadius:
                  "16px",
                padding:
                  "25px",
                boxShadow:
                  "0 8px 25px rgba(15,23,42,0.04)",
                minHeight:
                  "500px",
              }}
            >
              {!selectedStudent && (
                <div
                  style={{
                    minHeight:
                      "450px",
                    display:
                      "flex",
                    alignItems:
                      "center",
                    justifyContent:
                      "center",
                    flexDirection:
                      "column",
                    textAlign:
                      "center",
                    color:
                      "#64748b",
                  }}
                >
                  <div
                    style={{
                      fontSize:
                        "48px",
                      marginBottom:
                        "15px",
                    }}
                  >
                    🎓
                  </div>

                  <h2
                    style={{
                      margin:
                        "0 0 8px",
                      color:
                        "#334155",
                    }}
                  >
                    Select a student
                  </h2>

                  <p
                    style={{
                      maxWidth:
                        "420px",
                      lineHeight:
                        "1.6",
                    }}
                  >
                    Select a student from the list to
                    view or manage their academic
                    program and curriculum.
                  </p>
                </div>
              )}

              {selectedStudent && (
                <>
                  <div
                    style={{
                      display:
                        "flex",
                      alignItems:
                        "flex-start",
                      justifyContent:
                        "space-between",
                      gap:
                        "20px",
                      flexWrap:
                        "wrap",
                      paddingBottom:
                        "20px",
                      borderBottom:
                        "1px solid #e2e8f0",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          color:
                            "#2563eb",
                          fontSize:
                            "12px",
                          fontWeight:
                            "800",
                        }}
                      >
                        SELECTED STUDENT
                      </div>

                      <h2
                        style={{
                          margin:
                            "6px 0",
                          fontSize:
                            "25px",
                        }}
                      >
                        {
                          selectedStudentInfo.fullName
                        }
                      </h2>

                      <div
                        style={{
                          color:
                            "#64748b",
                          fontSize:
                            "14px",
                        }}
                      >
                        ID:{" "}
                        {
                          selectedStudentInfo.studentId
                        }
                        {" · "}
                        {
                          selectedStudentInfo.email
                        }
                      </div>
                    </div>

                    <div
                      style={{
                        padding:
                          "8px 12px",
                        borderRadius:
                          "999px",
                        background:
                          selectedAcademic.program
                            ? "#dcfce7"
                            : "#fef3c7",
                        color:
                          selectedAcademic.program
                            ? "#166534"
                            : "#92400e",
                        fontSize:
                          "12px",
                        fontWeight:
                          "700",
                      }}
                    >
                      {selectedAcademic.program
                        ? "PLACED"
                        : "NOT PLACED"}
                    </div>
                  </div>

                  {/* Current academic details */}

                  <div
                    style={{
                      display:
                        "grid",
                      gridTemplateColumns:
                        "repeat(3, minmax(0, 1fr))",
                      gap:
                        "12px",
                      marginTop:
                        "20px",
                      marginBottom:
                        "25px",
                    }}
                  >
                    <SmallInfo
                      label="College"
                      value={
                        selectedAcademic
                          .college
                          ?.name ||
                        "Not assigned"
                      }
                    />

                    <SmallInfo
                      label="Department"
                      value={
                        selectedAcademic
                          .department
                          ?.name ||
                        "Not assigned"
                      }
                    />

                    <SmallInfo
                      label="Current Program"
                      value={
                        selectedAcademic
                          .program
                          ?.code ||
                        "Not assigned"
                      }
                    />
                    <SmallInfo label="Allocated Department" value={staffProgression.allocatedDepartmentName || (staffProgression.status === "WAITLISTED_FOR_DEPARTMENT" ? "Waitlisted" : "Not allocated")} />
                    <SmallInfo label="Allocation Rank / Status" value={`${staffProgression.allocationRank ?? "—"} · ${staffProgression.status || "—"}`} />
                  </div>

                  <section style={{ marginBottom: "25px", padding: "18px", border: "1px solid #dbeafe", borderRadius: "12px", background: "#f8fbff" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "flex-start", flexWrap: "wrap" }}>
                      <div>
                        <div style={{ color: "#2563eb", fontSize: "11px", fontWeight: "800", letterSpacing: "0.7px" }}>
                          FRESHMAN PROGRESSION
                        </div>
                        <h3 style={{ margin: "5px 0 3px", fontSize: "18px" }}>Progression review</h3>
                        <div style={{ color: "#64748b", fontSize: "12px" }}>CGPA eligibility and GPA-ranked department placement</div>
                      </div>
                      <div style={{ padding: "7px 10px", borderRadius: "999px", background: staffProgression.eligible ? "#dcfce7" : "#fef3c7", color: staffProgression.eligible ? "#166534" : "#92400e", fontSize: "11px", fontWeight: "800" }}>
                        {staffProgression.status || (staffProgression.eligible ? "ELIGIBLE" : "PENDING")}
                      </div>
                    </div>

                    {staffProgression.reason && <div style={{ marginTop: "12px", color: "#475569", fontSize: "12px" }}>{staffProgression.reason}</div>}

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px", marginTop: "14px" }}>
                      <ProgressMetric label="GPA" value={staffProgression.gpa ?? "—"} detail={`Min ${staffProgression.minimumGpa ?? "—"}`} />
                      <ProgressMetric label="Approved" value={`${staffProgression.passedCourseCount ?? 0}/${staffProgression.courseCount ?? 0}`} detail="Passed / courses" />
                      <ProgressMetric label="F courses" value={staffProgression.failedCourseCount ?? staffProgression.failedCourses?.length ?? 0} detail="Failed" />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px", marginTop: "10px" }}>
                      <ProgressMetric label="Allocated department" value={staffProgression.allocatedDepartmentName || "—"} detail={staffProgression.allocatedDepartmentId ? `ID ${staffProgression.allocatedDepartmentId}` : "Not allocated"} />
                      <ProgressMetric label="Allocation rank" value={staffProgression.allocationRank ?? "—"} detail="Preference rank" />
                      <ProgressMetric label="Allocation status" value={staffProgression.status || "—"} detail="Server status" />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px", marginTop: "14px" }}>
                      <CourseSummary title="Failed-course summary" empty="No failed courses reported." courses={staffProgression.failedCourses || []} />
                      <CourseSummary title="Outstanding retakes" empty="No outstanding retakes reported." courses={staffProgression.outstandingRetakeCourses || []} />
                    </div>

                    <div style={{ marginTop: "12px", padding: "12px", border: "1px solid #e2e8f0", borderRadius: "9px", background: "#ffffff" }}>
                      <strong style={{ display: "block", marginBottom: "7px", color: "#334155", fontSize: "12px" }}>Ranked department preferences</strong>
                      {(staffProgression.preferences || []).length > 0 ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
                          {staffProgression.preferences.map((preference) => (
                            <span key={preference.departmentId} style={{ padding: "5px 8px", borderRadius: "999px", background: "#eff6ff", color: "#1d4ed8", fontSize: "11px", fontWeight: "700" }}>
                              {preference.rank}. {preference.departmentName}
                            </span>
                          ))}
                        </div>
                      ) : <span style={{ color: "#64748b", fontSize: "12px" }}>No department preferences submitted.</span>}
                    </div>

                  </section>

                  {/* Assignment form */}

                  <form
                    onSubmit={
                      handleSavePlacement
                    }
                  >
                    <h3
                      style={{
                        margin:
                          "0 0 15px",
                        fontSize:
                          "19px",
                      }}
                    >
                      Academic Placement
                    </h3>

                    <div
                      style={{
                        display:
                          "grid",
                        gridTemplateColumns:
                          "1fr 1fr",
                        gap:
                          "18px",
                      }}
                    >
                      <div>
                        <label
                          style={{
                            display:
                              "block",
                            marginBottom:
                              "7px",
                            fontSize:
                              "13px",
                            fontWeight:
                              "700",
                            color:
                              "#334155",
                          }}
                        >
                          Program
                        </label>

                        <select
                          value={
                            selectedProgramId
                          }
                          onChange={(
                            event
                          ) =>
                            handleProgramChange(
                              event
                                .target
                                .value
                            )
                          }
                          disabled={!canFinalizePlacement}
                          style={{
                            width:
                              "100%",
                            padding:
                              "11px 12px",
                            border:
                              "1px solid #cbd5e1",
                            borderRadius:
                              "8px",
                            background:
                              "#ffffff",
                            boxSizing:
                              "border-box",
                          }}
                        >
                          <option value="">
                            Select Program
                          </option>

                          {placementPrograms.map(
                            (
                              program
                            ) => (
                              <option
                                key={
                                  program.id
                                }
                                value={
                                  program.id
                                }
                              >
                                {
                                  program.code
                                }{" "}
                                -{" "}
                                {
                                  program.name
                                }
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      <div>
                        <label
                          style={{
                            display:
                              "block",
                            marginBottom:
                              "7px",
                            fontSize:
                              "13px",
                            fontWeight:
                              "700",
                            color:
                              "#334155",
                          }}
                        >
                          Curriculum
                        </label>

                        <select
                          value={
                            selectedCurriculumId
                          }
                          onChange={(
                            event
                          ) =>
                            setSelectedCurriculumId(
                              event
                                .target
                                .value
                            )
                          }
                          disabled={
                            !canFinalizePlacement ||
                            !selectedProgramId ||
                            loadingCurricula
                          }
                          style={{
                            width:
                              "100%",
                            padding:
                              "11px 12px",
                            border:
                              "1px solid #cbd5e1",
                            borderRadius:
                              "8px",
                            background:
                              "#ffffff",
                            boxSizing:
                              "border-box",
                          }}
                        >
                          <option value="">
                            {loadingCurricula
                              ? "Loading curricula..."
                              : "Select Curriculum"}
                          </option>

                          {curricula.map(
                            (
                              curriculum
                            ) => (
                              <option
                                key={
                                  curriculum.id
                                }
                                value={
                                  curriculum.id
                                }
                              >
                                {
                                  curriculum.name
                                }{" "}
                                (
                                {
                                  curriculum.version
                                }
                                )
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    </div>

                    {/* Selected curriculum information */}

                    {selectedCurriculumId && (
                      <div
                        style={{
                          marginTop:
                            "20px",
                          padding:
                            "17px",
                          background:
                            "#f8fafc",
                          border:
                            "1px solid #e2e8f0",
                          borderRadius:
                            "10px",
                        }}
                      >
                        {(() => {
                          const curriculum =
                            curricula.find(
                              (item) =>
                                Number(
                                  item.id
                                ) ===
                                Number(
                                  selectedCurriculumId
                                )
                            );

                          if (
                            !curriculum
                          ) {
                            return null;
                          }

                          return (
                            <div
                              style={{
                                display:
                                  "grid",
                                gridTemplateColumns:
                                  "repeat(4, 1fr)",
                                gap:
                                  "15px",
                              }}
                            >
                              <SmallInfo
                                label="Version"
                                value={
                                  curriculum.version
                                }
                              />

                              <SmallInfo
                                label="Effective Year"
                                value={
                                  curriculum.effectiveYear
                                }
                              />

                              <SmallInfo
                                label="Total Credits"
                                value={
                                  curriculum.totalCredits
                                }
                              />

                              <SmallInfo
                                label="Minimum Graduation"
                                value={
                                  curriculum.minimumGraduationCredits
                                }
                              />
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {!canFinalizePlacement && (
                      <div style={{ marginTop: "18px", padding: "11px 13px", borderRadius: "9px", background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", fontSize: "12px" }}>
                        Run GPA-ranked capacity allocation and allocate this student to a department before selecting a final program and curriculum.
                      </div>
                    )}

                    {/* Actions */}

                    <div
                      style={{
                        display:
                          "flex",
                        gap:
                          "10px",
                        marginTop:
                          "25px",
                        flexWrap:
                          "wrap",
                      }}
                    >
                      <button
                        type="submit"
                        disabled={
                          saving ||
                          !canFinalizePlacement ||
                          !selectedProgramId ||
                          !selectedCurriculumId
                        }
                        style={{
                          padding:
                            "12px 20px",
                          border:
                            "none",
                          borderRadius:
                            "8px",
                          background:
                            saving ||
                            !selectedProgramId ||
                            !selectedCurriculumId
                              ? "#94a3b8"
                              : "#2563eb",
                          color:
                            "#ffffff",
                          cursor:
                            saving ||
                            !selectedProgramId ||
                            !selectedCurriculumId
                              ? "not-allowed"
                              : "pointer",
                          fontWeight:
                            "700",
                        }}
                      >
                        {saving
                          ? "Saving..."
                          : "Save Academic Placement"}
                      </button>

                      <button
                        type="button"
                        onClick={
                          handleRemovePlacement
                        }
                        disabled={
                          saving ||
                          (!selectedAcademic
                            .programId &&
                            !selectedAcademic
                              .curriculumId)
                        }
                        style={{
                          padding:
                            "12px 20px",
                          border:
                            "1px solid #fecaca",
                          borderRadius:
                            "8px",
                          background:
                            "#ffffff",
                          color:
                            "#b91c1c",
                          cursor:
                            saving ||
                            (!selectedAcademic
                              .programId &&
                              !selectedAcademic
                                .curriculumId)
                              ? "not-allowed"
                              : "pointer",
                          fontWeight:
                            "700",
                        }}
                      >
                        Remove Placement
                      </button>
                    </div>
                  </form>
                </>
              )}
            </section>
          </div>
          </>
        )}
      </div>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Reusable components
|--------------------------------------------------------------------------
*/

function iconButtonStyle(disabled) {
  return {
    border: "1px solid #bfdbfe",
    borderRadius: "6px",
    background: disabled ? "#f1f5f9" : "#ffffff",
    color: disabled ? "#94a3b8" : "#1d4ed8",
    padding: "4px 7px",
    fontSize: "12px",
    cursor: disabled ? "not-allowed" : "pointer",
  };
}

function ProgressMetric({
  label,
  value,
  detail,
}) {
  return (
    <div
      style={{
        minWidth: 0,
        padding: "11px",
        border: "1px solid #e2e8f0",
        borderRadius: "9px",
        background: "#f8fafc",
      }}
    >
      <div style={{ color: "#64748b", fontSize: "10px", fontWeight: "800", textTransform: "uppercase", letterSpacing: "0.4px" }}>{label}</div>
      <div style={{ marginTop: "5px", color: "#0f172a", fontSize: "18px", fontWeight: "800", lineHeight: "1.2" }}>{value}</div>
      <div style={{ marginTop: "4px", color: "#64748b", fontSize: "10px" }}>{detail}</div>
    </div>
  );
}

function formatCourseLabel(course) {
  if (typeof course === "string") {
    return course;
  }

  const code = course?.courseCode || course?.code;
  const name = course?.courseName || course?.name;
  const grade = course?.letterGrade ? ` · ${course.letterGrade}` : "";
  const semester = course?.semester ? ` · ${course.semester}` : "";
  return `${code || "Course"}${name ? ` — ${name}` : ""}${grade}${semester}`;
}

function CourseSummary({
  title,
  empty,
  courses,
}) {
  return (
    <div style={{ padding: "14px", border: "1px solid #e2e8f0", borderRadius: "10px", background: "#ffffff" }}>
      <div style={{ color: "#334155", fontSize: "12px", fontWeight: "800" }}>{title}</div>
      {courses.length === 0 ? (
        <div style={{ marginTop: "8px", color: "#64748b", fontSize: "12px" }}>{empty}</div>
      ) : (
        <ul style={{ margin: "8px 0 0", paddingLeft: "18px", color: "#475569", fontSize: "12px", lineHeight: "1.6" }}>
          {courses.map((course, index) => (
            <li key={`${formatCourseLabel(course)}-${index}`}>{formatCourseLabel(course)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AcademicCard({
  label,
  value,
  code,
}) {
  return (
    <div
      style={{
        padding: "18px",
        border:
          "1px solid #e2e8f0",
        borderRadius: "12px",
        background:
          "#f8fafc",
      }}
    >
      <div
        style={{
          fontSize: "11px",
          fontWeight: "800",
          color: "#64748b",
          letterSpacing: "0.5px",
          textTransform:
            "uppercase",
        }}
      >
        {label}
      </div>

      <div
        style={{
          marginTop: "8px",
          fontSize: "15px",
          fontWeight: "700",
          color: "#0f172a",
          lineHeight: "1.5",
        }}
      >
        {value}
      </div>

      {code && (
        <div
          style={{
            marginTop: "4px",
            color: "#2563eb",
            fontSize: "12px",
            fontWeight: "700",
          }}
        >
          {code}
        </div>
      )}
    </div>
  );
}

function SmallInfo({
  label,
  value,
}) {
  return (
    <div>
      <div
        style={{
          fontSize: "10px",
          textTransform:
            "uppercase",
          color: "#64748b",
          fontWeight: "800",
          letterSpacing:
            "0.5px",
        }}
      >
        {label}
      </div>

      <div
        style={{
          marginTop: "4px",
          fontSize: "13px",
          fontWeight: "700",
          color: "#1e293b",
          lineHeight: "1.4",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  value,
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent:
          "space-between",
        gap: "15px",
        padding:
          "11px 0",
        borderBottom:
          "1px solid rgba(255,255,255,0.10)",
      }}
    >
      <span
        style={{
          color: "#94a3b8",
          fontSize: "12px",
        }}
      >
        {label}
      </span>

      <span
        style={{
          color: "#ffffff",
          fontSize: "12px",
          fontWeight: "700",
          textAlign: "right",
        }}
      >
        {value}
      </span>
    </div>
  );
}

export default StudentAcademicPlacement;
