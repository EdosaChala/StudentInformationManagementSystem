import { useEffect, useMemo, useRef, useState } from "react";
import { getStudents } from "../services/api";
import { getStudentGpaHistory } from "../services/gpaRecordApi";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";
import "./StudentInformationStorage.css";

const EMPTY_FILTERS = {
  department: "",
  program: "",
  yearLevel: "",
  academicYear: "",
  enrollmentYear: "",
  status: "",
  gender: "",
};

function departmentFor(student) {
  return student?.user?.department || student?.program?.department || null;
}

function programNameFor(student) {
  return student?.program?.name || student?.program?.code || student?.departmentProgram || student?.user?.department?.program || "Program not assigned";
}

function fullName(student) {
  return [student?.firstName, student?.middleName, student?.lastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ") || "Name not recorded";
}

function formatGpa(value) {
  return value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toFixed(2);
}

function prettyValue(value) {
  if (!value) return "Not recorded";
  return String(value).replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase());
}

function getTermLabel(term) {
  return `${term?.academicYear ?? "Year unavailable"} · Semester ${term?.semester ?? "—"}`;
}

function semesterLabel(value) {
  const semester = String(value || "").trim().toUpperCase();
  return ["III", "3", "SUMMER"].includes(semester)
    ? `Summer${semester === "SUMMER" ? "" : ` · ${semester}`}`
    : `Semester ${semester || "—"}`;
}

function semesterSortOrder(value) {
  const semester = String(value || "").trim().toUpperCase();
  if (["I", "1"].includes(semester)) return 1;
  if (["II", "2"].includes(semester)) return 2;
  if (["III", "3", "SUMMER"].includes(semester)) return 3;
  return 99;
}

function StudentInformationStorage() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyFilters, setHistoryFilters] = useState({ academicYear: "", semester: "", gradeStatus: "" });
  const [lastUpdated, setLastUpdated] = useState(null);
  const requestSequence = useRef(0);
  const recordSectionRef = useRef(null);

  async function loadDirectory(isRefresh = false) {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      const response = await getStudents();
      const records = Array.isArray(response?.students)
        ? response.students
        : Array.isArray(response) ? response : [];
      setStudents(records);
      setLastUpdated(new Date());
      if (selectedStudent) {
        const updatedStudent = records.find((student) => Number(student.id) === Number(selectedStudent.id));
        if (updatedStudent) setSelectedStudent(updatedStudent);
      }
    } catch (requestError) {
      setError(requestError.message || "Could not load student records from SIMS.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let active = true;
    getStudents()
      .then((response) => {
        if (!active) return;
        const records = Array.isArray(response?.students)
          ? response.students
          : Array.isArray(response) ? response : [];
        setStudents(records);
        setLastUpdated(new Date());
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Could not load student records from SIMS.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function openStudentRecord(student) {
    const requestId = ++requestSequence.current;
    setSelectedStudent(student);
    requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      recordSectionRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
    setHistory(null);
    setHistoryError("");
    setHistoryLoading(true);
    setHistoryFilters({ academicYear: "", semester: "", gradeStatus: "" });
    try {
      const result = await getStudentGpaHistory(student.id);
      if (requestId === requestSequence.current) setHistory(result);
    } catch (requestError) {
      if (requestId === requestSequence.current) {
        setHistoryError(requestError.message || "Could not load this student's academic history.");
      }
    } finally {
      if (requestId === requestSequence.current) setHistoryLoading(false);
    }
  }

  function clearSelectedRecord() {
    requestSequence.current += 1;
    setSelectedStudent(null);
    setHistory(null);
    setHistoryError("");
    setHistoryLoading(false);
  }

  const filterOptions = useMemo(() => {
    const departments = new Map();
    const programs = new Map();
    const yearLevels = new Set();
    const academicYears = new Set();
    const enrollmentYears = new Set();
    for (const student of students) {
      const department = departmentFor(student);
      if (department?.id) departments.set(String(department.id), department.name || department.code || `Department ${department.id}`);
      if (student.program?.id) programs.set(String(student.program.id), student.program.name || student.program.code || `Program ${student.program.id}`);
      if (student.yearLevel) yearLevels.add(String(student.yearLevel));
      for (const year of student.academicYears || []) {
        if (year !== null && year !== undefined && String(year).trim()) academicYears.add(String(year));
      }
      const enrollmentYear = String(student.enrollmentDate || "").slice(0, 4);
      if (/^\d{4}$/.test(enrollmentYear)) enrollmentYears.add(enrollmentYear);
    }
    const sortLabels = (map) => [...map].sort((left, right) => left[1].localeCompare(right[1]));
    return {
      departments: sortLabels(departments),
      programs: sortLabels(programs),
      yearLevels: [...yearLevels].sort((left, right) => Number(left) - Number(right)),
      academicYears: [...academicYears].sort((left, right) => right.localeCompare(left, undefined, { numeric: true })),
      enrollmentYears: [...enrollmentYears].sort((left, right) => right.localeCompare(left)),
    };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return students.filter((student) => {
      const department = departmentFor(student);
      const program = student.program;
      const curriculum = student.curriculum;
      const searchFields = [
        student.studentId, student.firstName, student.middleName, student.lastName, fullName(student),
        student.email, student.phone, student.address, student.dateOfBirth, student.enrollmentDate,
        student.gender, student.status, student.yearLevel, program?.code, program?.name,
        program?.degreeLevel, department?.code, department?.name, department?.college?.name,
        department?.college?.code, curriculum?.name, curriculum?.version, student.user?.email,
        ...(student.academicYears || []),
      ];
      const matchesSearch = !query || searchFields.some((value) => String(value ?? "").toLocaleLowerCase().includes(query));
      const matchesAcademicYear = !filters.academicYear || (student.academicYears || []).some((year) => String(year) === filters.academicYear);
      const matchesEnrollmentYear = !filters.enrollmentYear || String(student.enrollmentDate || "").slice(0, 4) === filters.enrollmentYear;
      return matchesSearch
        && (!filters.department || String(department?.id || "") === filters.department)
        && (!filters.program || String(program?.id || "") === filters.program)
        && (!filters.yearLevel || String(student.yearLevel || "") === filters.yearLevel)
        && matchesAcademicYear
        && matchesEnrollmentYear
        && (!filters.status || String(student.status || "").toUpperCase() === filters.status)
        && (!filters.gender || String(student.gender || "").toUpperCase() === filters.gender);
    });
  }, [students, search, filters]);

  const pagination = usePagination(filteredStudents, `${search}|${Object.values(filters).join("|")}`);
  const hasActiveFilters = Object.values(filters).some(Boolean);
  const activeStudentCount = students.filter((student) => String(student.status || "").toUpperCase() === "ACTIVE").length;
  const graduatedStudentCount = students.filter((student) => String(student.status || "").toUpperCase() === "GRADUATED").length;
  const selectedDepartment = departmentFor(selectedStudent);
  const selectedCollege = selectedDepartment?.college || selectedStudent?.program?.department?.college;

  const availableHistoryYears = useMemo(() => {
    const years = new Set((history?.terms || []).map((term) => String(term.academicTerm?.academicYear ?? "")));
    return [...years].filter(Boolean).sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
  }, [history]);

  const availableHistorySemesters = useMemo(() => {
    const semesters = new Set((history?.terms || []).map((term) => String(term.academicTerm?.semester ?? "").trim()).filter(Boolean));
    return [...semesters].sort((left, right) => semesterSortOrder(left) - semesterSortOrder(right) || left.localeCompare(right));
  }, [history]);

  const visibleTerms = useMemo(() => (history?.terms || []).filter((term) => {
    const academicTerm = term.academicTerm || {};
    if (historyFilters.academicYear && String(academicTerm.academicYear) !== historyFilters.academicYear) return false;
    if (historyFilters.semester && String(academicTerm.semester) !== historyFilters.semester) return false;
    const courses = term.courses || [];
    return !historyFilters.gradeStatus || courses.some((course) => (course.gradeStatus || "NOT_RECORDED") === historyFilters.gradeStatus);
  }).map((term) => ({
    ...term,
    visibleCourses: (term.courses || []).filter((course) => !historyFilters.gradeStatus || (course.gradeStatus || "NOT_RECORDED") === historyFilters.gradeStatus),
  })), [history, historyFilters]);

  return (
    <main className="sis-page">
      <header className="sis-page-header">
        <div className="sis-heading-copy">
          <div className="sis-eyebrow"><span className="sis-eyebrow-mark" /> MEKDELA AMBA UNIVERSITY · REGISTRAR WORKSPACE</div>
          <h1>Student Information Storage</h1>
          <p>A secure, searchable student directory with the academic record carried across every available year and semester.</p>
        </div>
        <div className="sis-header-actions">
          <span className="sis-updated">{lastUpdated ? `Records refreshed ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(lastUpdated)}` : "Live SIMS records"}</span>
          <button type="button" className="sis-refresh-button" onClick={() => loadDirectory(true)} disabled={loading || refreshing}>
            <span aria-hidden="true" className={refreshing ? "sis-refresh-icon is-spinning" : "sis-refresh-icon"}>↻</span>
            {refreshing ? "Refreshing" : "Refresh records"}
          </button>
        </div>
      </header>

      {error && <div className="sis-alert sis-alert-error" role="alert"><strong>Student records unavailable</strong><span>{error}</span><button type="button" onClick={() => loadDirectory(true)}>Try again</button></div>}

      <section className="sis-stat-grid" aria-label="Student record summary">
        <SummaryCard label="Student records" value={loading ? "—" : students.length.toLocaleString()} caption="Records returned by SIMS" tone="navy" icon="▦" />
        <SummaryCard label="Active students" value={loading ? "—" : activeStudentCount.toLocaleString()} caption="Current profile status" tone="green" icon="↗" />
        <SummaryCard label="Graduated" value={loading ? "—" : graduatedStudentCount.toLocaleString()} caption="Historical student profiles" tone="violet" icon="✓" />
        <SummaryCard label="Matching records" value={loading ? "—" : filteredStudents.length.toLocaleString()} caption="After search and filters" tone="cyan" icon="⌕" />
      </section>

      <section className="sis-workspace">
        <section className="sis-filter-panel" aria-label="Student directory filters">
          <div className="sis-filter-toolbar">
            <div className="sis-filter-heading"><span className="sis-filter-heading-icon" aria-hidden="true">⌘</span><div><span className="sis-section-kicker">DIRECTORY FILTERS</span><h2>Refine the list</h2></div></div>
            <p className="sis-filter-description">Narrow the live student directory using academic placement, enrollment, or profile details.</p>
            <div className="sis-filter-actions"><span className="sis-filter-active">{Object.values(filters).filter(Boolean).length} active</span><button type="button" className="sis-clear-filters" disabled={!hasActiveFilters} onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters <span aria-hidden="true">↺</span></button></div>
          </div>
          <div className="sis-filter-controls">
            <FilterSelect label="Department" value={filters.department} options={filterOptions.departments} onChange={(value) => setFilters((current) => ({ ...current, department: value }))} />
            <FilterSelect label="Program" value={filters.program} options={filterOptions.programs} onChange={(value) => setFilters((current) => ({ ...current, program: value }))} />
            <FilterSelect label="Year level" value={filters.yearLevel} options={filterOptions.yearLevels.map((year) => [year, `Year ${year}`])} onChange={(value) => setFilters((current) => ({ ...current, yearLevel: value }))} />
            <FilterSelect label="Academic year" value={filters.academicYear} options={filterOptions.academicYears.map((year) => [year, year])} onChange={(value) => setFilters((current) => ({ ...current, academicYear: value }))} />
            <FilterSelect label="Enrollment year" value={filters.enrollmentYear} options={filterOptions.enrollmentYears.map((year) => [year, year])} onChange={(value) => setFilters((current) => ({ ...current, enrollmentYear: value }))} />
            <FilterSelect label="Student status" value={filters.status} options={[["ACTIVE", "Active"], ["INACTIVE", "Inactive"], ["GRADUATED", "Graduated"]]} onChange={(value) => setFilters((current) => ({ ...current, status: value }))} />
            <FilterSelect label="Gender" value={filters.gender} options={[["MALE", "Male"], ["FEMALE", "Female"], ["OTHER", "Other"]]} onChange={(value) => setFilters((current) => ({ ...current, gender: value }))} />
          </div>
        </section>

        <div className="sis-directory-column">
          <section className="sis-directory-card">
            <div className="sis-directory-toolbar">
              <div><span className="sis-section-kicker">STUDENT DIRECTORY</span><h2>Find a student</h2><p>Search the stored profile, placement, contact details, or academic years.</p></div>
              <div className="sis-record-total"><strong>{filteredStudents.length.toLocaleString()}</strong><span>matching records</span></div>
            </div>
            <label className="sis-search-box">
              <SearchIcon />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ID, name, email, phone, address, program…" aria-label="Search all student information" />
              {search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}>×</button>}
              <kbd>SEARCH</kbd>
            </label>
            <div className="sis-table-wrap">
              <table className="sis-student-table">
                <thead><tr><th>Student</th><th>Academic placement</th><th>Contact</th><th>Enrolled</th><th>Status</th><th aria-label="Record action" /></tr></thead>
                <tbody>
                  {loading ? <tr><td colSpan="6"><TableMessage title="Loading student records" detail="Connecting to the system's student directory…" loading /></td></tr>
                    : filteredStudents.length === 0 ? <tr><td colSpan="6"><TableMessage title={students.length ? "No matching students" : "No student records returned"} detail={students.length ? "Adjust the search or clear one or more filters." : "There are no student profiles available from the current SIMS data source."} /></td></tr>
                      : pagination.visibleItems.map((student) => {
                        const department = departmentFor(student);
                        const isSelected = Number(selectedStudent?.id) === Number(student.id);
                        return <tr key={student.id} className={isSelected ? "is-selected" : ""}>
                          <td><div className="sis-person-cell"><span className="sis-avatar">{fullName(student).split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase()}</span><div><strong>{fullName(student)}</strong><span className="sis-student-id">{student.studentId || "ID not recorded"}</span></div></div></td>
                          <td><div className="sis-placement-cell"><strong>{programNameFor(student)}</strong><span>{department?.name || "Department not assigned"}{student.yearLevel ? ` · Year ${student.yearLevel}` : ""}</span></div></td>
                          <td><div className="sis-contact-cell"><span>{student.email || "Email not recorded"}</span><span>{student.phone || "Phone not recorded"}</span></div></td>
                          <td className="sis-date-cell">{student.enrollmentDate || "—"}</td>
                          <td><StatusPill value={student.status} /></td>
                          <td><button className={isSelected ? "sis-open-record is-current" : "sis-open-record"} type="button" onClick={() => openStudentRecord(student)}>{isSelected ? "Viewing" : "Open record"}<span aria-hidden="true">↗</span></button></td>
                        </tr>;
                      })}
                </tbody>
              </table>
            </div>
            {!loading && <Pagination {...pagination} />}
          </section>
        </div>
      </section>

      {selectedStudent && <section ref={recordSectionRef} className="sis-record-section" aria-live="polite" aria-label={`Selected student record for ${fullName(selectedStudent)}`} tabIndex={-1}>
        <div className="sis-record-header">
          <div className="sis-record-identity"><span className="sis-avatar sis-avatar-large">{fullName(selectedStudent).split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase()}</span><div><span className="sis-record-open-label"><i /> SELECTED STUDENT RECORD</span><h2>{fullName(selectedStudent)}</h2><p>{selectedStudent.studentId || "ID not recorded"}<span>·</span>{programNameFor(selectedStudent)}<span>·</span>{selectedDepartment?.name || "Department not assigned"}</p></div></div>
          <button type="button" className="sis-close-record" onClick={clearSelectedRecord} aria-label="Close student record">×</button>
        </div>

        <div className="sis-profile-grid">
          <ProfileSection title="Personal information" icon="01">
            <ProfileField label="Full name" value={fullName(selectedStudent)} />
            <ProfileField label="Gender" value={prettyValue(selectedStudent.gender)} />
            <ProfileField label="Date of birth" value={selectedStudent.dateOfBirth || "Not recorded"} />
            <ProfileField label="Student status" value={<StatusPill value={selectedStudent.status} />} />
            <ProfileField label="Address" value={selectedStudent.address || "Not recorded"} wide />
          </ProfileSection>
          <ProfileSection title="Academic placement" icon="02">
            <ProfileField label="Program" value={programNameFor(selectedStudent)} />
            <ProfileField label="Department" value={selectedDepartment?.name || "Not assigned"} />
            <ProfileField label="College" value={selectedCollege?.name || "Not recorded"} />
            <ProfileField label="Curriculum" value={selectedStudent.curriculum?.name || "Not assigned"} />
            <ProfileField label="Year level" value={selectedStudent.yearLevel ? `Year ${selectedStudent.yearLevel}` : "Not recorded"} />
          </ProfileSection>
          <ProfileSection title="Contact & enrollment" icon="03">
            <ProfileField label="Student email" value={selectedStudent.email || "Not recorded"} />
            <ProfileField label="Phone" value={selectedStudent.phone || "Not recorded"} />
            <ProfileField label="Enrollment date" value={selectedStudent.enrollmentDate || "Not recorded"} />
            <ProfileField label="Academic years on record" value={(selectedStudent.academicYears || []).length ? [...selectedStudent.academicYears].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })).join(", ") : "No enrollment years returned"} wide />
          </ProfileSection>
        </div>

        <div className="sis-history-heading"><div><span className="sis-section-kicker">ACADEMIC ARCHIVE</span><h3>Grades & CGPA by semester</h3><p>Chronological course history from the student's enrollments and academic terms.</p></div>{history && <div className="sis-overall-cgpa"><span>Overall CGPA</span><strong>{formatGpa(history.cumulativeGpa)}</strong><small>Approved credit-bearing grades</small></div>}</div>

        {historyLoading && <div className="sis-history-state"><span className="sis-inline-spinner" /><div><strong>Loading academic history</strong><p>Retrieving this student's available course and semester records…</p></div></div>}
        {historyError && !historyLoading && <div className="sis-alert sis-alert-error" role="alert"><strong>Academic history unavailable</strong><span>{historyError}</span></div>}
        {history && !historyLoading && <>
          <div className="sis-history-summary">
            <HistoryMetric label="Approved credits" value={Number(history.totalApprovedCreditHours || 0).toFixed(2)} />
            <HistoryMetric label="Quality points" value={Number(history.totalApprovedGradePoints || 0).toFixed(2)} />
            <HistoryMetric label="Semesters returned" value={history.terms?.length || 0} />
            <HistoryMetric label="Courses awaiting approval" value={history.pendingGradeCount || 0} />
          </div>
          {history.hasUnassignedApprovedGrades && <div className="sis-history-warning"><strong>CGPA timeline requires attention</strong><span>{Number(history.unassignedApprovedCreditHours || 0).toFixed(2)} approved credits have no identifiable academic term. The system withholds the running and overall CGPA until those course records are assigned correctly.</span></div>}
          <div className="sis-history-filters">
            <span>Filter this timeline</span>
            <select aria-label="Filter history by academic year" value={historyFilters.academicYear} onChange={(event) => setHistoryFilters((current) => ({ ...current, academicYear: event.target.value }))}><option value="">All academic years</option>{availableHistoryYears.map((year) => <option key={year} value={year}>{year}</option>)}</select>
            <select aria-label="Filter history by semester" value={historyFilters.semester} onChange={(event) => setHistoryFilters((current) => ({ ...current, semester: event.target.value }))}><option value="">All semesters</option>{availableHistorySemesters.map((semester) => <option key={semester} value={semester}>{semesterLabel(semester)}</option>)}</select>
            <select aria-label="Filter history by grade status" value={historyFilters.gradeStatus} onChange={(event) => setHistoryFilters((current) => ({ ...current, gradeStatus: event.target.value }))}><option value="">All grade statuses</option><option value="APPROVED">Approved</option><option value="PUBLISHED">Published</option><option value="SENT_TO_DEPARTMENT_HEAD">Sent to Department Head</option><option value="RETURNED">Returned</option><option value="DRAFT">Draft</option><option value="NOT_RECORDED">Not graded</option></select>
            {(historyFilters.academicYear || historyFilters.semester || historyFilters.gradeStatus) && <button type="button" onClick={() => setHistoryFilters({ academicYear: "", semester: "", gradeStatus: "" })}>Reset</button>}
          </div>
          <p className="sis-grade-policy">Only approved, credit-bearing grades contribute to semester GPA and CGPA. Other recorded grades and dropped courses remain visible and are not counted.</p>
          {visibleTerms.length === 0 && <TableMessage title={history.terms?.length ? "No semesters match these filters" : "No semester history available"} detail={history.terms?.length ? "Change the academic year, semester, or grade status filters to see more records." : "No course records with a recognized academic term were returned for this student."} />}
          <div className="sis-term-list">
            {visibleTerms.map((term) => <TermCard key={term.academicTerm.id} term={term} />)}
          </div>
          {history.unassignedCourses?.length > 0 && (!historyFilters.academicYear && !historyFilters.semester) && <UnassignedCourses courses={history.unassignedCourses} gradeStatusFilter={historyFilters.gradeStatus} />}
        </>}
      </section>}
    </main>
  );
}

function SummaryCard({ label, value, caption, tone, icon }) {
  return <article className={`sis-summary-card tone-${tone}`}><span className="sis-summary-icon" aria-hidden="true">{icon}</span><div><span className="sis-summary-label">{label}</span><strong>{value}</strong><small>{caption}</small></div></article>;
}

function FilterSelect({ label, value, options, onChange }) {
  return <label className="sis-filter-field"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}><option value="">All {label.toLowerCase()}</option>{options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select></label>;
}

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.5" /><path d="m16 16 4.2 4.2" /></svg>;
}

function StatusPill({ value }) {
  const status = String(value || "UNKNOWN").toUpperCase();
  return <span className={`sis-status-pill status-${status.toLowerCase()}`}><i />{prettyValue(status)}</span>;
}

function TableMessage({ title, detail, loading = false }) {
  return <div className="sis-empty-state">{loading && <span className="sis-inline-spinner" />}<div><strong>{title}</strong><p>{detail}</p></div></div>;
}

function ProfileSection({ title, icon, children }) {
  return <article className="sis-profile-card"><div className="sis-profile-card-heading"><span>{icon}</span><h4>{title}</h4></div><div className="sis-profile-fields">{children}</div></article>;
}

function ProfileField({ label, value, wide = false }) {
  return <div className={wide ? "sis-profile-field is-wide" : "sis-profile-field"}><span>{label}</span><strong>{value}</strong></div>;
}

function HistoryMetric({ label, value }) {
  return <div className="sis-history-metric"><span>{label}</span><strong>{value}</strong></div>;
}

function TermCard({ term }) {
  const academicTerm = term.academicTerm || {};
  return <article className="sis-term-card">
    <header className="sis-term-card-header"><div><span className="sis-term-index">{String(academicTerm.semester || "").toUpperCase() === "II" ? "02" : "01"}</span><div><h4>{getTermLabel(academicTerm)}</h4><span>{term.totalCourseCount} course{term.totalCourseCount === 1 ? "" : "s"} · {term.approvedCourseCount} approved</span></div></div><div className="sis-term-gpas"><div><span>Semester GPA</span><strong>{formatGpa(term.semesterGpa)}</strong></div><div><span>Running CGPA</span><strong>{formatGpa(term.cumulativeGpa)}</strong></div><div><span>Approved credits</span><strong>{Number(term.approvedCreditHours || 0).toFixed(2)}</strong></div></div></header>
    <div className="sis-history-table-wrap"><table className="sis-history-table"><thead><tr><th>Course</th><th>Year</th><th>Credits</th><th>Number grade</th><th>Letter</th><th>Grade points</th><th>Grade status</th><th>GPA</th></tr></thead><tbody>{term.visibleCourses.map((course) => <tr key={course.enrollmentId}><td><strong>{course.courseName || "Course information unavailable"}</strong><span>{course.courseCode || "Course code not recorded"}</span></td><td>{course.yearLevel ? `Year ${course.yearLevel}` : "—"}</td><td>{Number(course.creditHours || 0).toFixed(2)}</td><td>{course.numberGrade === null || course.numberGrade === undefined ? "—" : Number(course.numberGrade).toFixed(2)}</td><td><strong>{course.letterGrade || "—"}</strong></td><td>{course.gradePoints === null || course.gradePoints === undefined ? "—" : Number(course.gradePoints).toFixed(2)}</td><td><StatusPill value={course.gradeStatus || "NOT_RECORDED"} /></td><td>{course.countedInGpa ? <span className="sis-counted">Counted</span> : <span className="sis-not-counted">Not counted</span>}{course.enrollmentStatus === "DROPPED" && <small className="sis-dropped-note">Dropped course</small>}</td></tr>)}</tbody></table></div>
  </article>;
}

function UnassignedCourses({ courses, gradeStatusFilter }) {
  const visibleCourses = courses.filter((course) => !gradeStatusFilter || (course.gradeStatus || "NOT_RECORDED") === gradeStatusFilter);
  if (!visibleCourses.length) return null;
  return <article className="sis-unassigned-card"><div><span className="sis-section-kicker">TERM DATA NEEDS REVIEW</span><h4>Courses without an identifiable academic term</h4><p>These records stay visible, but cannot be placed in the semester timeline or used for running CGPA.</p></div><div className="sis-history-table-wrap"><table className="sis-history-table"><thead><tr><th>Course</th><th>Recorded semester</th><th>Year</th><th>Score</th><th>Letter</th><th>Status</th></tr></thead><tbody>{visibleCourses.map((course) => <tr key={course.enrollmentId}><td><strong>{course.courseName}</strong><span>{course.courseCode || "Course code not recorded"}</span></td><td>{course.semester || "—"}</td><td>{course.yearLevel ? `Year ${course.yearLevel}` : "—"}</td><td>{course.numberGrade === null || course.numberGrade === undefined ? "—" : Number(course.numberGrade).toFixed(2)}</td><td>{course.letterGrade || "—"}</td><td><StatusPill value={course.gradeStatus || "NOT_RECORDED"} /></td></tr>)}</tbody></table></div></article>;
}

export default StudentInformationStorage;
