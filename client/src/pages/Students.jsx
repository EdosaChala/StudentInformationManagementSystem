import { useEffect, useMemo, useState } from "react";

import {
  getStudents,
  createStudent,
  updateStudent,
  deleteStudent
} from "../services/api";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";
import { normalizeEthiopianMobile } from "../utils/ethiopianValidation";
import {
  GMAIL_EMAIL_MESSAGE,
  isValidGmailEmail,
} from "../utils/emailValidation";

function getStudentDepartment(student) {
  return student?.user?.department || student?.program?.department || null;
}

function getStudentProgramName(student) {
  return student?.program?.name || student?.program?.code || student?.departmentProgram || student?.user?.department?.program || "Not assigned";
}

function Students() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(() => ({
    departmentId: new URLSearchParams(window.location.search).get("departmentId") || "",
    programId: "",
    yearLevel: "",
    academicYear: "",
    enrollmentYear: "",
    status: "",
    gender: "",
  }));

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] =
    useState(null);

  const [form, setForm] = useState({
    studentId: "",
    firstName: "",
    lastName: "",
    email: "",
    dateOfBirth: "",
    gender: "MALE",
    phone: "",
    address: "",
    enrollmentDate: "",
    status: "ACTIVE"
  });

  const storedUser =
    localStorage.getItem("sims_user");

  let currentUser = null;

  try {
    currentUser = storedUser
      ? JSON.parse(storedUser)
      : null;
  } catch {
    currentUser = null;
  }

  const role = currentUser?.role;

  const canCreate =
    role === "ADMIN" ||
    role === "REGISTRAR";

  const canEdit =
    canCreate ||
    role === "DEPARTMENT_HEAD";

  const canDelete =
    role === "ADMIN" ||
    role === "REGISTRAR";

  const canViewFilters = canCreate || role === "COLLEAGUE_DEAN";

  useEffect(() => {
    loadStudents();
  }, []);

  async function loadStudents() {
    try {
      setLoading(true);
      setError("");

      const response = await getStudents();

      setStudents(
        Array.isArray(response?.students)
          ? response.students
          : []
      );
    } catch (err) {
      setError(
        err.message ||
          "Failed to load students."
      );
    } finally {
      setLoading(false);
    }
  }

  function openCreateForm() {
    setEditingStudent(null);

    setForm({
      studentId: "",
      firstName: "",
      lastName: "",
      email: "",
      dateOfBirth: "",
      gender: "MALE",
      phone: "",
      address: "",
      enrollmentDate:
        new Date()
          .toISOString()
          .slice(0, 10),
      status: "ACTIVE"
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(student) {
    setEditingStudent(student);

    setForm({
      studentId: student.studentId || "",
      firstName: student.firstName || "",
      lastName: student.lastName || "",
      email: student.email || "",
      dateOfBirth: student.dateOfBirth || "",
      gender: student.gender || "MALE",
      phone: student.phone || "",
      address: student.address || "",
      enrollmentDate:
        student.enrollmentDate || "",
      status: student.status || "ACTIVE"
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.studentId.trim() ||
      !form.firstName.trim() ||
      !form.lastName.trim() ||
      !form.email.trim()
    ) {
      setError(
        "Student ID, first name, last name, and email are required."
      );
      return;
    }

    if (!isValidGmailEmail(form.email)) {
      setError(GMAIL_EMAIL_MESSAGE);
      return;
    }

    const normalizedPhone = normalizeEthiopianMobile(form.phone);
    if (form.phone.trim() && !normalizedPhone) {
      setError("Enter a valid Ethiopian mobile number: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.");
      return;
    }
    const studentPayload = {
      ...form,
      phone: normalizedPhone || null,
    };

    try {
      setSaving(true);

      if (editingStudent) {
        await updateStudent(
          editingStudent.id,
          studentPayload
        );

        setSuccess(
          "Student updated successfully."
        );
      } else {
        await createStudent(studentPayload);

        setSuccess(
          "Student created successfully."
        );
      }

      setShowForm(false);

      await loadStudents();
    } catch (err) {
      setError(
        err.message ||
          "Failed to save student."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(student) {
    const confirmed = window.confirm(
      `Delete student ${student.firstName} ${student.lastName}?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      await deleteStudent(student.id);

      setSuccess(
        "Student deleted successfully."
      );

      await loadStudents();
    } catch (err) {
      setError(
        err.message ||
          "Failed to delete student."
      );
    }
  }

  const filterOptions = useMemo(() => {
    const departments = new Map();
    const programs = new Map();
    const academicYears = new Set();
    const enrollmentYears = new Set();

    for (const student of students) {
      const department = getStudentDepartment(student);
      const program = student.program;
      if (department?.id) {
        departments.set(String(department.id), department.name || department.code || `Department ${department.id}`);
      }
      if (program?.id) {
        programs.set(String(program.id), program.name || program.code || `Program ${program.id}`);
      }
      for (const year of student.academicYears || []) {
        if (year !== null && year !== undefined && String(year).trim()) {
          academicYears.add(String(year));
        }
      }
      if (student.enrollmentDate) {
        const year = String(student.enrollmentDate).slice(0, 4);
        if (/^\d{4}$/.test(year)) enrollmentYears.add(year);
      }
    }

    return {
      departments: [...departments].sort((a, b) => a[1].localeCompare(b[1])),
      programs: [...programs].sort((a, b) => a[1].localeCompare(b[1])),
      academicYears: [...academicYears].sort((a, b) => b.localeCompare(a, undefined, { numeric: true })),
      enrollmentYears: [...enrollmentYears].sort((a, b) => b.localeCompare(a)),
    };
  }, [students]);

  const selectedDepartmentDuration = filters.departmentId
    ? Number(
        students
          .map(getStudentDepartment)
          .find((department) => String(department?.id) === filters.departmentId)
          ?.durationYears || 5
      )
    : Math.max(
        5,
        ...students.map((student) => Number(getStudentDepartment(student)?.durationYears || 4))
      );
  const yearLevelOptions = Array.from(
    { length: Math.max(1, Math.min(10, selectedDepartmentDuration)) },
    (_, index) => ({ value: String(index + 1), label: `Year ${index + 1}` })
  );

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const filteredStudents = useMemo(() => {
    const text = search.trim().toLowerCase();
    return students.filter(
      (student) => {
        const department = getStudentDepartment(student);
        const departmentId = department?.id;
        const programId = student.program?.id;
        const searchable = [
          student.studentId,
          student.firstName,
          student.middleName,
          student.lastName,
          student.email,
          student.phone,
          getStudentProgramName(student),
          department?.name,
        ].some((value) => String(value || "").toLowerCase().includes(text));
        const matchesSearch = !text || searchable;
        const matchesAcademicYear = !filters.academicYear ||
          (student.academicYears || []).some((year) => String(year) === filters.academicYear);
        const matchesEnrollmentYear = !filters.enrollmentYear ||
          String(student.enrollmentDate || "").slice(0, 4) === filters.enrollmentYear;

        return matchesSearch &&
          (!filters.departmentId || String(departmentId || "") === filters.departmentId) &&
          (!filters.programId || String(programId || "") === filters.programId) &&
          (!filters.yearLevel || Number(student.yearLevel) === Number(filters.yearLevel)) &&
          matchesAcademicYear &&
          matchesEnrollmentYear &&
          (!filters.status || String(student.status || "").toUpperCase() === filters.status) &&
          (!filters.gender || String(student.gender || "").toUpperCase() === filters.gender);
      }
    );
  }, [students, search, filters]);

  const studentPagination = usePagination(
    filteredStudents,
    [search, ...Object.values(filters)].join("|")
  );

  function updateFilter(name, value) {
    setFilters((current) => ({
      ...current,
      [name]: value,
      ...(name === "departmentId" ? { yearLevel: "" } : {}),
    }));
  }

  function clearFilters() {
    setFilters({
      departmentId: "",
      programId: "",
      yearLevel: "",
      academicYear: "",
      enrollmentYear: "",
      status: "",
      gender: "",
    });
  }

  return (
    <>
      <style>{styles}</style>

      <div className="students-page">

        {/* =================================
            HEADER
        ================================= */}

        <div className="students-header">

          <div>
            <span className="page-label">
              SIMS MANAGEMENT SYSTEM
            </span>

            <h2>Student Management</h2>

            <p>
              {role === "COLLEAGUE_DEAN"
                ? "View students across your college departments. Freshmen temporarily assigned to General Department appear in this list under that department."
                : "Manage student profiles and academic records."}
            </p>
          </div>

          {canCreate && (
            <button
              type="button"
              className="primary-button"
              onClick={openCreateForm}
            >
              <span className="button-icon">
                +
              </span>

              Add Student
            </button>
          )}

        </div>


        {/* =================================
            MESSAGES
        ================================= */}

        {error && (
          <div className="alert alert-error">

            <div className="alert-icon">
              !
            </div>

            <div>
              <strong>
                Something went wrong
              </strong>

              <p>{error}</p>
            </div>

          </div>
        )}

        {success && (
          <div className="alert alert-success">

            <div className="alert-icon">
              ✓
            </div>

            <div>
              <strong>
                Success
              </strong>

              <p>{success}</p>
            </div>

          </div>
        )}


        {/* =================================
            SEARCH
        ================================= */}

        <div className="search-card">

          <div className="search-label">
            <span className="search-icon">
              🔍
            </span>

            <div>
              <strong>
                Search Students
              </strong>

              <small>
                Search by ID, name, email, phone, program or department
              </small>
            </div>
          </div>

          <div className="search-input-wrapper">

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search students..."
            />

            {search && (
              <button
                type="button"
                className="clear-search"
                onClick={() => setSearch("")}
              >
                ×
              </button>
            )}

          </div>

        </div>


        <div className={canViewFilters ? "students-workspace" : ""}>
          {canViewFilters && (
            <aside className="students-filter-sidebar" aria-label="Student filters">
              <div className="filter-sidebar-heading">
                <div>
                  <span className="filter-sidebar-kicker">REFINE LIST</span>
                  <h3>Student filters</h3>
                </div>
                <span className="filter-count">{activeFilterCount}</span>
              </div>

              <p className="filter-sidebar-copy">
                {role === "COLLEAGUE_DEAN"
                  ? "Filter students across departments in your assigned college."
                  : "Narrow university-wide records by academic placement and enrollment."}
              </p>

              <FilterSelect
                label="Department"
                name="departmentId"
                value={filters.departmentId}
                onChange={updateFilter}
                options={filterOptions.departments.map(([value, label]) => ({ value, label }))}
              />
              <FilterSelect
                label="Program"
                name="programId"
                value={filters.programId}
                onChange={updateFilter}
                options={filterOptions.programs.map(([value, label]) => ({ value, label }))}
              />
              <FilterSelect
                label="Year level"
                name="yearLevel"
                value={filters.yearLevel}
                onChange={updateFilter}
                options={yearLevelOptions}
              />
              <FilterSelect
                label="Academic year"
                name="academicYear"
                value={filters.academicYear}
                onChange={updateFilter}
                options={filterOptions.academicYears.map((year) => ({ value: year, label: year }))}
              />
              <FilterSelect
                label="Enrollment year"
                name="enrollmentYear"
                value={filters.enrollmentYear}
                onChange={updateFilter}
                options={filterOptions.enrollmentYears.map((year) => ({ value: year, label: year }))}
              />
              <FilterSelect
                label="Student status"
                name="status"
                value={filters.status}
                onChange={updateFilter}
                options={["ACTIVE", "INACTIVE", "GRADUATED"].map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() }))}
              />
              <FilterSelect
                label="Gender"
                name="gender"
                value={filters.gender}
                onChange={updateFilter}
                options={["MALE", "FEMALE", "OTHER"].map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() }))}
              />

              <button type="button" className="clear-filters-button" onClick={clearFilters} disabled={!activeFilterCount}>
                Clear all filters
              </button>
            </aside>
          )}

          <div className={canViewFilters ? "students-results-column" : ""}>

        {/* =================================
            STATISTICS
        ================================= */}

        <div className="student-stats">

          <InfoCard
            title="Total Students"
            value={students.length}
            icon="👨‍🎓"
            color="blue"
          />

          <InfoCard
            title="Active"
            value={
              students.filter(
                (student) =>
                  student.status === "ACTIVE"
              ).length
            }
            icon="✓"
            color="green"
          />

          <InfoCard
            title="Graduated"
            value={
              students.filter(
                (student) =>
                  student.status === "GRADUATED"
              ).length
            }
            icon="🎓"
            color="purple"
          />

          <InfoCard
            title="Showing"
            value={filteredStudents.length}
            icon="👁"
            color="orange"
          />

        </div>


        {/* =================================
            LOADING
        ================================= */}

        {loading && (
          <div className="loading-card">

            <div className="loading-spinner"></div>

            <h3>Loading Students</h3>

            <p>
              Please wait while student
              records are being loaded.
            </p>

          </div>
        )}


        {/* =================================
            STUDENTS TABLE
        ================================= */}

        {!loading && (
          <div className="students-table-card">

            <div className="table-top">

              <div>
                <h3>
                  Student Records
                </h3>

                <p>
                  {filteredStudents.length}{" "}
                  student
                  {filteredStudents.length !== 1
                    ? "s"
                    : ""}{" "}
                  displayed
                </p>
              </div>

              <div className="record-count">
                {students.length} Total
              </div>

            </div>


            <div className="table-scroll">

              <table className="students-table">

                <thead>
                  <tr>

                    {[
                      "Student ID",
                      "Name",
                      "Program / Department",
                      "Year level",
                      "Email",
                      "Gender",
                      "Phone",
                      "Enrollment Date",
                      "Status",
                      "Actions"
                    ].map((heading) => (
                      <th key={heading}>
                        {heading}
                      </th>
                    ))}

                  </tr>
                </thead>


                <tbody>

                  {filteredStudents.length === 0 ? (

                    <tr>

                      <td
                        colSpan="10"
                        className="empty-cell"
                      >

                        <div className="empty-icon">
                          📭
                        </div>

                        <h4>
                          No students found
                        </h4>

                        <p>
                          Try changing your
                          search criteria.
                        </p>

                      </td>

                    </tr>

                  ) : (

                    studentPagination.visibleItems.map(
                      (student) => (

                        <tr key={student.id}>

                          <td>
                            <span className="student-id">
                              {student.studentId}
                            </span>
                          </td>


                          <td>

                            <div className="student-name">

                              <div className="avatar">
                                {(
                                  student.firstName?.[0] ||
                                  ""
                                ).toUpperCase()}
                              </div>

                              <div>
                                <strong>
                                  {student.firstName}{" "}
                                  {student.lastName}
                                </strong>

                                <small>
                                  Student
                                </small>
                              </div>

                            </div>

                          </td>


                          <td>
                            <div className="placement-cell">
                              <strong>{getStudentProgramName(student)}</strong>
                              <small>{getStudentDepartment(student)?.name || "No department"}</small>
                            </div>
                          </td>

                          <td>{student.yearLevel ? `Year ${student.yearLevel}` : "—"}</td>

                          <td>
                            <span className="email-text">
                              {student.email}
                            </span>
                          </td>


                          <td>
                            {student.gender}
                          </td>


                          <td>
                            {student.phone || "-"}
                          </td>


                          <td>
                            {student.enrollmentDate || "-"}
                          </td>


                          <td>

                            <span
                              className={`status ${
                                String(
                                  student.status
                                ).toLowerCase()
                              }`}
                            >
                              <span className="status-dot"></span>

                              {student.status}
                            </span>

                          </td>


                          <td>

                            <div className="action-buttons">

                              {canEdit && (
                                <button
                                  type="button"
                                  className="edit-button"
                                  onClick={() =>
                                    openEditForm(
                                      student
                                    )
                                  }
                                >
                                  ✏ Edit
                                </button>
                              )}

                              {canDelete && (
                                <button
                                  type="button"
                                  className="delete-button"
                                  onClick={() =>
                                    handleDelete(
                                      student
                                    )
                                  }
                                >
                                  🗑 Delete
                                </button>
                              )}

                            </div>

                          </td>

                        </tr>

                      )
                    )

                  )}

                </tbody>

              </table>

            </div>
            <Pagination {...studentPagination} />

          </div>
        )}

          </div>
        </div>


        {/* =================================
            STUDENT FORM MODAL
        ================================= */}

        {showForm && (

          <div className="modal-overlay">

            <div className="student-modal">

              <div className="modal-header">

                <div>

                  <span className="modal-label">
                    STUDENT RECORD
                  </span>

                  <h3>
                    {editingStudent
                      ? "Edit Student"
                      : "Add Student"}
                  </h3>

                  <p>
                    {editingStudent
                      ? "Update student information below."
                      : "Enter the student's information below."
                    }
                  </p>

                </div>

                <button
                  type="button"
                  className="close-button"
                  onClick={() =>
                    setShowForm(false)
                  }
                >
                  ×
                </button>

              </div>


              <form onSubmit={handleSubmit}>

                <div className="form-grid">

                  <Field
                    label="Student ID"
                    name="studentId"
                    value={form.studentId}
                    onChange={handleChange}
                    required
                  />

                  <Field
                    label="Email"
                    name="email"
                    type="email"
                    pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                    value={form.email}
                    onChange={handleChange}
                    required
                  />

                  <Field
                    label="First Name"
                    name="firstName"
                    value={form.firstName}
                    onChange={handleChange}
                    required
                  />

                  <Field
                    label="Last Name"
                    name="lastName"
                    value={form.lastName}
                    onChange={handleChange}
                    required
                  />

                  <Field
                    label="Date of Birth"
                    name="dateOfBirth"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={handleChange}
                  />

                  <SelectField
                    label="Gender"
                    name="gender"
                    value={form.gender}
                    onChange={handleChange}
                    options={[
                      "MALE",
                      "FEMALE"
                    ]}
                  />

                  <Field
                    label="Phone"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="0911 234 567 or +251 911 234 567"
                    helperText="Ethiopian mobile: local 09/07 (10 digits) or international +2519/+2517 (9 digits after +251)."
                  />

                  <Field
                    label="Enrollment Date"
                    name="enrollmentDate"
                    type="date"
                    value={
                      form.enrollmentDate
                    }
                    onChange={handleChange}
                  />

                  <div className="full-field">

                    <label>
                      Address
                    </label>

                    <textarea
                      name="address"
                      value={form.address}
                      onChange={handleChange}
                      rows="3"
                      placeholder="Enter student's address..."
                    />

                  </div>

                  <SelectField
                    label="Status"
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                    options={[
                      "ACTIVE",
                      "INACTIVE",
                      "GRADUATED"
                    ]}
                  />

                </div>


                <div className="form-actions">

                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() =>
                      setShowForm(false)
                    }
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="save-button"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingStudent
                        ? "Update Student"
                        : "Create Student"}
                  </button>

                </div>

              </form>

            </div>

          </div>

        )}

      </div>
    </>
  );
}


/* =========================================
   INFO CARD
========================================= */

function InfoCard({
  title,
  value,
  icon,
  color
}) {
  return (
    <div className={`info-card ${color}`}>

      <div className="info-card-icon">
        {icon}
      </div>

      <div className="info-card-content">

        <span>
          {title}
        </span>

        <strong>
          {value}
        </strong>

      </div>

    </div>
  );
}


/* =========================================
   INPUT FIELD
========================================= */

function Field({
  label,
  name,
  type = "text",
  value,
  onChange,
  required = false,
  placeholder = "",
  helperText = "",
}) {
  return (
    <div className="form-field">

      <label htmlFor={name}>
        {label}

        {required && (
          <span className="required">
            *
          </span>
        )}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
      />

      {helperText && <small className="field-help">{helperText}</small>}

    </div>
  );
}


/* =========================================
   SELECT FIELD
========================================= */

function SelectField({
  label,
  name,
  value,
  onChange,
  options
}) {
  return (
    <div className="form-field">

      <label htmlFor={name}>
        {label}
      </label>

      <select
        id={name}
        name={name}
        value={value}
        onChange={onChange}
      >

        {options.map((option) => (
          <option
            key={option}
            value={option}
          >
            {option}
          </option>
        ))}

      </select>

    </div>
  );
}

function FilterSelect({ label, name, value, onChange, options }) {
  return (
    <label className="student-filter-field" htmlFor={`student-filter-${name}`}>
      <span>{label}</span>
      <select
        id={`student-filter-${name}`}
        value={value}
        onChange={(event) => onChange(name, event.target.value)}
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}


/* =========================================
   ALL CSS
========================================= */

const styles = `

/* =========================================
   PAGE
========================================= */

.students-page {
  min-height: 100vh;
  padding: 32px;

  box-sizing: border-box;

  background:
    linear-gradient(
      135deg,
      #f8fafc 0%,
      #eef2ff 100%
    );

  color: #111827;
}


/* =========================================
   HEADER
========================================= */

.students-header {
  display: flex;

  align-items: flex-start;
  justify-content: space-between;

  gap: 20px;

  margin-bottom: 28px;
  padding: 28px 30px;

  background:
    rgba(255, 255, 255, 0.94);

  border: 1px solid #e5e7eb;

  border-radius: 18px;

  box-shadow:
    0 10px 30px
    rgba(15, 23, 42, 0.06);

  backdrop-filter: blur(10px);
}


.page-label {
  display: inline-block;

  margin-bottom: 8px;

  color: #4f46e5;

  font-size: 11px;
  font-weight: 800;

  letter-spacing: 1.5px;
}


.students-header h2 {
  margin: 0 0 7px;

  color: #111827;

  font-size: 30px;
  font-weight: 800;
}


.students-header p {
  margin: 0;

  color: #6b7280;

  font-size: 14px;
}


/* =========================================
   PRIMARY BUTTON
========================================= */

.primary-button {
  display: inline-flex;

  align-items: center;
  justify-content: center;

  gap: 8px;

  padding: 11px 17px;

  border: none;

  border-radius: 9px;

  background:
    linear-gradient(
      135deg,
      #4f46e5,
      #2563eb
    );

  color: #ffffff;

  font-size: 14px;
  font-weight: 700;

  cursor: pointer;

  box-shadow:
    0 5px 15px
    rgba(37, 99, 235, 0.25);

  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}


.primary-button:hover {
  transform: translateY(-2px);

  box-shadow:
    0 8px 20px
    rgba(37, 99, 235, 0.32);
}


.button-icon {
  font-size: 20px;

  line-height: 1;
}


/* =========================================
   ALERTS
========================================= */

.alert {
  display: flex;

  align-items: center;

  gap: 13px;

  margin-bottom: 18px;

  padding: 15px 18px;

  border-radius: 12px;
}


.alert strong {
  display: block;

  margin-bottom: 3px;

  font-size: 14px;
}


.alert p {
  margin: 0;

  font-size: 13px;
}


.alert-icon {
  display: flex;

  align-items: center;
  justify-content: center;

  flex-shrink: 0;

  width: 35px;
  height: 35px;

  border-radius: 50%;

  color: #ffffff;

  font-weight: 800;
}


.alert-error {
  background: #fef2f2;

  border: 1px solid #fecaca;

  color: #991b1b;
}


.alert-error .alert-icon {
  background: #ef4444;
}


.alert-success {
  background: #f0fdf4;

  border: 1px solid #bbf7d0;

  color: #166534;
}


.alert-success .alert-icon {
  background: #22c55e;
}


/* =========================================
   SEARCH
========================================= */

.search-card {
  display: flex;

  align-items: center;

  gap: 25px;

  margin-bottom: 20px;

  padding: 18px 20px;

  background: #ffffff;

  border: 1px solid #e5e7eb;

  border-radius: 14px;

  box-shadow:
    0 5px 18px
    rgba(15, 23, 42, 0.04);
}


.search-label {
  display: flex;

  align-items: center;

  gap: 11px;

  min-width: 230px;
}


.search-label strong {
  display: block;

  margin-bottom: 2px;

  color: #374151;

  font-size: 14px;
}


.search-label small {
  display: block;

  color: #9ca3af;

  font-size: 11px;
}


.search-icon {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 40px;
  height: 40px;

  background: #eef2ff;

  border-radius: 10px;

  font-size: 17px;
}


.search-input-wrapper {
  position: relative;

  flex: 1;
}


.search-input-wrapper input {
  width: 100%;

  box-sizing: border-box;

  padding: 12px 42px 12px 15px;

  color: #111827;

  background: #f8fafc;

  border:
    1px solid #dbe1ea;

  border-radius: 9px;

  outline: none;

  font-size: 14px;

  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}


.search-input-wrapper input:focus {
  background: #ffffff;

  border-color: #6366f1;

  box-shadow:
    0 0 0 3px
    rgba(99, 102, 241, 0.1);
}


.clear-search {
  position: absolute;

  top: 50%;
  right: 10px;

  transform: translateY(-50%);

  width: 25px;
  height: 25px;

  border: none;

  border-radius: 50%;

  background: #e5e7eb;

  color: #4b5563;

  cursor: pointer;

  font-size: 17px;

  line-height: 1;
}


/* =========================================
   STATISTICS
========================================= */
.students-workspace {
  display: block;
}
.students-results-column {
  min-width: 0;
}
.students-filter-sidebar {
  display: grid;
  grid-template-columns: repeat(4, minmax(155px, 1fr));
  align-items: end;
  gap: 12px;
  margin-bottom: 20px;
  padding: 18px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 15px;
  box-shadow: 0 7px 22px rgba(15, 23, 42, 0.05);
}
.filter-sidebar-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  grid-column: 1 / -1;
}
.filter-sidebar-kicker {
  color: #6366f1;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 1.2px;
}
.filter-sidebar-heading h3 {
  margin: 4px 0 0;
  color: #111827;
  font-size: 17px;
}
.filter-count {
  display: grid;
  min-width: 26px;
  height: 26px;
  place-items: center;
  padding: 0 6px;
  color: #4338ca;
  background: #eef2ff;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 800;
}
.filter-sidebar-copy {
  grid-column: 1 / -1;
  margin: -5px 0 2px;
  color: #6b7280;
  font-size: 11px;
  line-height: 1.5;
}
.student-filter-field {
  display: block;
  min-width: 0;
  margin: 0;
}
.student-filter-field > span {
  display: block;
  margin-bottom: 5px;
  color: #374151;
  font-size: 11px;
  font-weight: 700;
}
.student-filter-field select {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 10px;
  color: #1f2937;
  background: #f9fafb;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 12px;
  outline: none;
}
.student-filter-field select:focus {
  background: #ffffff;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}
.clear-filters-button {
  width: 100%;
  min-height: 36px;
  margin: 0;
  padding: 9px 12px;
  color: #4338ca;
  background: #eef2ff;
  border: 1px solid #c7d2fe;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.clear-filters-button:disabled {
  color: #9ca3af;
  background: #f9fafb;
  border-color: #e5e7eb;
  cursor: not-allowed;
}

.student-stats {
  display: grid;

  grid-template-columns:
    repeat(4, minmax(0, 1fr));

  gap: 17px;

  margin-bottom: 22px;
}


.info-card {
  position: relative;

  display: flex;

  align-items: center;

  gap: 15px;

  padding: 20px;

  overflow: hidden;

  background: #ffffff;

  border:
    1px solid #e5e7eb;

  border-radius: 15px;

  box-shadow:
    0 5px 18px
    rgba(15, 23, 42, 0.05);

  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}


.info-card:hover {
  transform: translateY(-3px);

  box-shadow:
    0 12px 25px
    rgba(15, 23, 42, 0.09);
}


.info-card::before {
  content: "";

  position: absolute;

  top: 0;
  left: 0;

  width: 4px;
  height: 100%;

  background: #6366f1;
}


.info-card.blue::before {
  background: #3b82f6;
}


.info-card.green::before {
  background: #10b981;
}


.info-card.purple::before {
  background: #8b5cf6;
}


.info-card.orange::before {
  background: #f59e0b;
}


.info-card-icon {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 46px;
  height: 46px;

  flex-shrink: 0;

  background: #f3f4f6;

  border-radius: 12px;

  font-size: 19px;
}


.info-card-content span {
  display: block;

  margin-bottom: 5px;

  color: #6b7280;

  font-size: 12px;
  font-weight: 600;
}


.info-card-content strong {
  display: block;

  color: #111827;

  font-size: 27px;
  font-weight: 800;
}


/* =========================================
   TABLE CARD
========================================= */

.students-table-card {
  background: #ffffff;

  border:
    1px solid #e5e7eb;

  border-radius: 16px;

  overflow: hidden;

  box-shadow:
    0 7px 22px
    rgba(15, 23, 42, 0.05);
}


.table-top {
  display: flex;

  align-items: center;
  justify-content: space-between;

  gap: 15px;

  padding: 21px 23px;

  border-bottom:
    1px solid #eef2f7;
}


.table-top h3 {
  margin: 0 0 4px;

  color: #111827;

  font-size: 18px;
  font-weight: 750;
}


.table-top p {
  margin: 0;

  color: #9ca3af;

  font-size: 12px;
}


.record-count {
  padding: 7px 11px;

  color: #4338ca;

  background: #eef2ff;

  border-radius: 999px;

  font-size: 11px;
  font-weight: 700;
}


/* =========================================
   TABLE
========================================= */

.table-scroll {
  width: 100%;

  overflow-x: auto;
}


.students-table {
  width: 100%;

  min-width: 1050px;

  border-collapse: collapse;
}


.students-table th {
  padding: 14px 18px;

  background: #f8fafc;

  color: #64748b;

  border-bottom:
    1px solid #e5e7eb;

  font-size: 11px;
  font-weight: 800;

  text-align: left;

  text-transform: uppercase;

  letter-spacing: 0.5px;
}


.students-table td {
  padding: 15px 18px;

  color: #374151;

  border-bottom:
    1px solid #f1f5f9;

  font-size: 13px;

  vertical-align: middle;
}


.students-table tbody tr {
  transition:
    background 0.2s ease;
}


.students-table tbody tr:hover {
  background: #f8fafc;
}


.students-table tbody tr:last-child td {
  border-bottom: none;
}


.student-id {
  display: inline-block;

  padding: 5px 8px;

  color: #4338ca;

  background: #eef2ff;

  border-radius: 6px;

  font-size: 12px;

  font-weight: 700;
}


/* =========================================
   STUDENT NAME
========================================= */

.student-name {
  display: flex;

  align-items: center;

  gap: 10px;
}


.avatar {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 35px;
  height: 35px;

  flex-shrink: 0;

  color: #ffffff;

  background:
    linear-gradient(
      135deg,
      #6366f1,
      #8b5cf6
    );

  border-radius: 50%;

  font-size: 13px;
  font-weight: 800;
}


.student-name strong {
  display: block;

  margin-bottom: 2px;

  color: #1f2937;

  font-size: 13px;
}


.student-name small {
  display: block;

  color: #9ca3af;

  font-size: 10px;
}

.placement-cell strong,
.placement-cell small {
  display: block;
}
.placement-cell strong {
  color: #374151;
  font-size: 12px;
}
.placement-cell small {
  margin-top: 3px;
  color: #9ca3af;
  font-size: 10px;
}

.email-text {
  color: #4b5563;

  font-size: 12px;
}


/* =========================================
   STATUS
========================================= */

.status {
  display: inline-flex;

  align-items: center;

  gap: 6px;

  padding: 6px 10px;

  border-radius: 999px;

  font-size: 10px;
  font-weight: 800;
}


.status-dot {
  width: 6px;
  height: 6px;

  border-radius: 50%;

  background: currentColor;
}


.status.active {
  color: #047857;

  background: #d1fae5;
}


.status.inactive {
  color: #b91c1c;

  background: #fee2e2;
}


.status.graduated {
  color: #6d28d9;

  background: #ede9fe;
}


/* =========================================
   ACTION BUTTONS
========================================= */

.action-buttons {
  display: flex;

  gap: 7px;
}


.edit-button,
.delete-button {
  padding: 7px 10px;

  border-radius: 7px;

  font-size: 11px;
  font-weight: 700;

  cursor: pointer;

  transition:
    transform 0.15s ease,
    background 0.15s ease;
}


.edit-button:hover,
.delete-button:hover {
  transform: translateY(-1px);
}


.edit-button {
  color: #4338ca;

  background: #eef2ff;

  border:
    1px solid #c7d2fe;
}


.edit-button:hover {
  background: #e0e7ff;
}


.delete-button {
  color: #b91c1c;

  background: #fff1f2;

  border:
    1px solid #fecdd3;
}


.delete-button:hover {
  background: #ffe4e6;
}


/* =========================================
   EMPTY
========================================= */

.empty-cell {
  padding: 65px 20px !important;

  text-align: center;

  color: #6b7280;
}


.empty-icon {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 55px;
  height: 55px;

  margin: 0 auto 12px;

  background: #f3f4f6;

  border-radius: 50%;

  font-size: 23px;
}


.empty-cell h4 {
  margin: 0 0 5px;

  color: #374151;

  font-size: 15px;
}


.empty-cell p {
  margin: 0;

  color: #9ca3af;

  font-size: 12px;
}


/* =========================================
   LOADING
========================================= */

.loading-card {
  display: flex;

  align-items: center;
  justify-content: center;

  flex-direction: column;

  min-height: 280px;

  background: #ffffff;

  border:
    1px solid #e5e7eb;

  border-radius: 16px;

  box-shadow:
    0 7px 22px
    rgba(15, 23, 42, 0.05);
}


.loading-spinner {
  width: 43px;
  height: 43px;

  margin-bottom: 16px;

  border:
    4px solid #e5e7eb;

  border-top-color:
    #4f46e5;

  border-radius: 50%;

  animation:
    spin 0.8s linear infinite;
}


@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}


.loading-card h3 {
  margin: 0 0 6px;

  color: #374151;

  font-size: 16px;
}


.loading-card p {
  margin: 0;

  color: #9ca3af;

  font-size: 13px;
}


/* =========================================
   MODAL
========================================= */

.modal-overlay {
  position: fixed;

  inset: 0;

  display: flex;

  align-items: center;
  justify-content: center;

  padding: 20px;

  background:
    rgba(15, 23, 42, 0.58);

  z-index: 1000;

  backdrop-filter: blur(4px);
}


.student-modal {
  width: 100%;

  max-width: 720px;

  max-height: 90vh;

  overflow-y: auto;

  background: #ffffff;

  border-radius: 18px;

  box-shadow:
    0 25px 60px
    rgba(15, 23, 42, 0.25);

  animation:
    modalIn 0.2s ease;
}


@keyframes modalIn {
  from {
    opacity: 0;

    transform:
      translateY(15px)
      scale(0.98);
  }

  to {
    opacity: 1;

    transform:
      translateY(0)
      scale(1);
  }
}


/* =========================================
   MODAL HEADER
========================================= */

.modal-header {
  display: flex;

  align-items: flex-start;
  justify-content: space-between;

  gap: 20px;

  padding: 25px 27px;

  border-bottom:
    1px solid #eef2f7;
}


.modal-label {
  display: block;

  margin-bottom: 6px;

  color: #6366f1;

  font-size: 10px;
  font-weight: 800;

  letter-spacing: 1.3px;
}


.modal-header h3 {
  margin: 0 0 5px;

  color: #111827;

  font-size: 21px;
}


.modal-header p {
  margin: 0;

  color: #9ca3af;

  font-size: 12px;
}


.close-button {
  display: flex;

  align-items: center;
  justify-content: center;

  width: 35px;
  height: 35px;

  flex-shrink: 0;

  border: none;

  border-radius: 8px;

  background: #f3f4f6;

  color: #6b7280;

  font-size: 23px;

  cursor: pointer;

  transition:
    background 0.2s ease;
}


.close-button:hover {
  background: #e5e7eb;

  color: #111827;
}


/* =========================================
   FORM
========================================= */

.student-modal form {
  padding: 25px 27px;
}


.form-grid {
  display: grid;

  grid-template-columns:
    repeat(2, minmax(0, 1fr));

  gap: 18px;
}


.form-field label,
.full-field label {
  display: block;

  margin-bottom: 7px;

  color: #374151;

  font-size: 12px;
  font-weight: 700;
}


.required {
  margin-left: 3px;

  color: #ef4444;
}


.form-field input,
.form-field select,
.full-field textarea {
  width: 100%;

  box-sizing: border-box;

  padding: 11px 12px;

  color: #111827;

  background: #ffffff;

  border:
    1px solid #d1d5db;

  border-radius: 8px;

  outline: none;

  font-size: 13px;

  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}


.form-field input:focus,
.form-field select:focus,
.full-field textarea:focus {
  border-color: #6366f1;

  box-shadow:
    0 0 0 3px
    rgba(99, 102, 241, 0.1);
}


.full-field {
  grid-column: 1 / -1;
}


.full-field textarea {
  resize: vertical;

  min-height: 85px;
}


.form-actions {
  display: flex;

  justify-content: flex-end;

  gap: 10px;

  margin-top: 25px;

  padding-top: 20px;

  border-top:
    1px solid #eef2f7;
}


.cancel-button,
.save-button {
  padding: 10px 17px;

  border-radius: 8px;

  font-size: 13px;
  font-weight: 700;

  cursor: pointer;
}


.cancel-button {
  color: #374151;

  background: #ffffff;

  border:
    1px solid #d1d5db;
}


.cancel-button:hover {
  background: #f9fafb;
}


.save-button {
  color: #ffffff;

  background:
    linear-gradient(
      135deg,
      #4f46e5,
      #2563eb
    );

  border: none;

  box-shadow:
    0 5px 13px
    rgba(37, 99, 235, 0.2);
}


.save-button:hover {
  background:
    linear-gradient(
      135deg,
      #4338ca,
      #1d4ed8
    );
}


.save-button:disabled {
  opacity: 0.6;

  cursor: not-allowed;
}


/* =========================================
   RESPONSIVE
========================================= */

@media (max-width: 900px) {

  .students-filter-sidebar {
    grid-template-columns: repeat(3, minmax(150px, 1fr));
    gap: 12px;
  }

  .students-page {
    padding: 20px;
  }


  .student-stats {
    grid-template-columns:
      repeat(2, minmax(0, 1fr));
  }


  .search-card {
    flex-direction: column;

    align-items: stretch;

    gap: 15px;
  }


  .search-label {
    min-width: 0;
  }

}


@media (max-width: 650px) {

  .students-filter-sidebar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    padding: 15px;
  }

  .students-page {
    padding: 12px;
  }


  .students-header {
    flex-direction: column;

    padding: 21px;
  }


  .students-header h2 {
    font-size: 24px;
  }


  .primary-button {
    width: 100%;
  }


  .student-stats {
    grid-template-columns: 1fr;
  }


  .form-grid {
    grid-template-columns: 1fr;
  }


  .full-field {
    grid-column: auto;
  }


  .student-modal {
    max-height: 95vh;

    border-radius: 13px;
  }


  .modal-header {
    padding: 20px;
  }


  .student-modal form {
    padding: 20px;
  }


  .form-actions {
    flex-direction: column-reverse;
  }


  .cancel-button,
  .save-button {
    width: 100%;
  }

}

`;

export default Students;
