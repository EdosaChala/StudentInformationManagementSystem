import { useEffect, useMemo, useRef, useState } from "react";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";
import {
  getUsers,
  createUser,
  updateUser,
  getDepartments,
  getColleges
} from "../services/api";
import { normalizeEthiopianMobile } from "../utils/ethiopianValidation";
import {
  GMAIL_EMAIL_MESSAGE,
  isValidGmailEmail,
} from "../utils/emailValidation";

const ROLES = [
  "ADMIN",
  "REGISTRAR",
  "DEPARTMENT_HEAD",
  "LECTURE",
  "STUDENT",
  "COLLEAGUE_DEAN"
];

const GENDERS = ["MALE", "FEMALE", "OTHER"];

const STUDENT_STATUSES = [
  "ACTIVE",
  "INACTIVE",
  "GRADUATED"
];

const EMPTY_FORM = {
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  password: "",
  role: "STUDENT",
  departmentId: "",
  collegeId: "",
  staffId: "",
  // Student-specific
  studentId: "",
  dateOfBirth: "",
  gender: "",
  phone: "",
  address: "",
  enrollmentDate: "",
  studentStatus: "ACTIVE",
  programId: "",
  curriculumId: "",
  yearLevel: ""
};

function Users() {
  const currentUser = JSON.parse(
    localStorage.getItem("sims_user") || "null"
  );
  const actorRole = String(currentUser?.role || "").trim().toUpperCase();
  const isAdmin = actorRole === "ADMIN";
  const isRegistrar = actorRole === "REGISTRAR";
  const creatableRoles = isRegistrar
    ? ["DEPARTMENT_HEAD", "LECTURE", "STUDENT"]
    : ROLES;

  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [colleges, setColleges] = useState([]);

  const [loading, setLoading] = useState(isAdmin);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [showForm, setShowForm] = useState(false);
  const formSectionRef = useRef(null);
  const firstNameInputRef = useRef(null);
  const [editingUserId, setEditingUserId] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);

  /* =======================================================
     LOAD USERS + DEPARTMENTS
  ======================================================= */

useEffect(() => {
  if (isAdmin) {
    loadUsers();
    loadColleges();
  }
  loadDepartments();

  function handleDepartmentsChanged() {
    loadDepartments();
  }

  window.addEventListener(
    "sims-departments-changed",
    handleDepartmentsChanged
  );

  return () => {
    window.removeEventListener(
      "sims-departments-changed",
      handleDepartmentsChanged
    );
  };
}, [isAdmin]);

  async function loadUsers({ background = false } = {}) {
    try {
      if (!background) setLoading(true);
      setError("");

      const response = await getUsers();

      const userList = Array.isArray(response)
        ? response
        : response?.users ||
          response?.data?.users ||
          response?.data ||
          [];

      setUsers(
        Array.isArray(userList)
          ? userList
          : []
      );
    } catch (err) {
      console.error("loadUsers error:", err);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load users."
      );
    } finally {
      if (!background) setLoading(false);
    }
  }

  async function refreshUsers() {
    try {
      setRefreshing(true);
      await loadUsers({ background: true });
    } finally {
      setRefreshing(false);
    }
  }

  async function loadColleges() {
    try {
      const response = await getColleges();
      const list = Array.isArray(response) ? response : response?.colleges || response?.data?.colleges || response?.data || [];
      setColleges(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("loadColleges error:", err);
      setColleges([]);
    }
  }

  async function loadDepartments() {
    try {
      const response = await getDepartments();

      const list = Array.isArray(response)
        ? response
        : response?.departments ||
          response?.data?.departments ||
          response?.data ||
          [];

      setDepartments(
        Array.isArray(list) ? list : []
      );
    } catch (err) {
      console.error(
        "loadDepartments error:",
        err
      );
      // Non-fatal; departments may not be set up yet
      setDepartments([]);
    }
  }

  /* =======================================================
     FORM
  ======================================================= */

  function handleInputChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  function openCreateForm() {
    setEditingUserId(null);
    setForm({
      ...EMPTY_FORM
    });

    setError("");
    setSuccess("");
    setShowForm(true);
    window.requestAnimationFrame(() => {
      formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      firstNameInputRef.current?.focus({ preventScroll: true });
    });
  }

  function openEditForm(user) {
    setEditingUserId(user.id);

    const student = user.student || {};

    setForm({
      firstName: user.firstName || "",
      middleName: user.middleName || "",
      lastName: user.lastName || "",
      email: user.email || "",
      password: "",
      role: user.role || "STUDENT",
      departmentId:
        user.departmentId !== undefined &&
        user.departmentId !== null
          ? String(user.departmentId)
          : "",
      collegeId: user.collegeId !== undefined && user.collegeId !== null ? String(user.collegeId) : "",
      // Student-specific
      studentId: student.studentId || "",
      dateOfBirth: student.dateOfBirth || "",
      gender: student.gender || "",
      phone: student.phone || "",
      address: student.address || "",
      enrollmentDate:
        student.enrollmentDate || "",
      studentStatus:
        student.status || "ACTIVE",
      programId:
        student.programId !== undefined &&
        student.programId !== null
          ? String(student.programId)
          : "",
      curriculumId:
        student.curriculumId !== undefined &&
        student.curriculumId !== null
          ? String(student.curriculumId)
          : "",
      yearLevel:
        student.yearLevel !== undefined &&
        student.yearLevel !== null
          ? String(student.yearLevel)
          : ""
    });

    setError("");
    setSuccess("");
    setShowForm(true);
    window.requestAnimationFrame(() => {
      formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      firstNameInputRef.current?.focus({ preventScroll: true });
    });
  }

  function closeForm() {
    setShowForm(false);
    setEditingUserId(null);
    setForm({
      ...EMPTY_FORM
    });
  }

  function validateEmail(email) {
    return isValidGmailEmail(email);
  }

  /* =======================================================
     CREATE / UPDATE
  ======================================================= */

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const firstName = form.firstName.trim();
    const middleName = form.middleName.trim();
    const lastName = form.lastName.trim();
    const email = form.email.trim().toLowerCase();
    const password = form.password;

    if (
      !firstName ||
      !lastName ||
      !email ||
      !form.role
    ) {
      setError(
        "First name, last name, email, and role are required."
      );
      return;
    }

    if (!validateEmail(email)) {
      setError(
        GMAIL_EMAIL_MESSAGE
      );
      return;
    }

    if (
      !editingUserId &&
      password.length < 8
    ) {
      setError(
        "New user password must contain at least 8 characters."
      );
      return;
    }

    if (
      editingUserId &&
      password.length > 0 &&
      password.length < 8
    ) {
      setError(
        "New password must contain at least 8 characters."
      );
      return;
    }

    if (
      !editingUserId &&
      form.role === "DEPARTMENT_HEAD" &&
      !form.staffId.trim()
    ) {
      setError("A Faculty Staff ID is required for a Department Head account.");
      return;
    }

    const departmentRequiredRoles = ["LECTURE", "DEPARTMENT_HEAD"];

    if (
      departmentRequiredRoles.includes(
        form.role
      ) &&
      !form.departmentId
    ) {
      setError(
        `${formatRole(
          form.role
        )} must be assigned to a department.`
      );
      return;
    }

    if (form.role === "COLLEAGUE_DEAN" && !form.collegeId) {
      setError("Choose the college this College account represents.");
      return;
    }

    // Student-specific validation
    if (form.role === "STUDENT") {
      const normalizedPhone = normalizeEthiopianMobile(form.phone);
      if (form.phone.trim() && !normalizedPhone) {
        setError("Enter a valid Ethiopian mobile number: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.");
        return;
      }

      if (
        form.yearLevel &&
        (Number(form.yearLevel) < 1 ||
          Number(form.yearLevel) > 10)
      ) {
        setError(
          "Year level must be between 1 and 10."
        );
        return;
      }
    }

    try {
      setSaving(true);

      // Base user payload
      const payload = {
        firstName,
        middleName:
          middleName.length > 0
            ? middleName
            : null,
        lastName,
        email,
        role: form.role,
        departmentId:
          form.departmentId !== ""
            ? Number(form.departmentId)
            : null,
        collegeId: form.role === "COLLEAGUE_DEAN" && form.collegeId ? Number(form.collegeId) : null
      };

      if (form.role === "DEPARTMENT_HEAD" && !editingUserId) {
        payload.staffId = form.staffId.trim();
      }

      if (password.trim()) {
        payload.password = password;
      }

      // Add student-specific fields when role is STUDENT
      if (form.role === "STUDENT") {
        payload.studentId =
          form.studentId.trim() || undefined;
        payload.dateOfBirth =
          form.dateOfBirth || null;
        payload.gender =
          form.gender || null;
        payload.phone =
          normalizeEthiopianMobile(form.phone) || null;
        payload.address =
          form.address.trim() || null;
        payload.enrollmentDate =
          form.enrollmentDate || null;
        payload.studentStatus =
          form.studentStatus || "ACTIVE";
        payload.programId =
          form.programId !== ""
            ? Number(form.programId)
            : null;
        payload.curriculumId =
          form.curriculumId !== ""
            ? Number(form.curriculumId)
            : null;
        payload.yearLevel =
          form.yearLevel !== ""
            ? Number(form.yearLevel)
            : null;
      }

      if (editingUserId) {
        const response = await updateUser(
          editingUserId,
          payload
        );

        setSuccess(
          response?.message ||
            response?.data?.message ||
            "User updated successfully."
        );
      } else {
        const response = await createUser(
          payload
        );

        setSuccess(
          response?.message ||
            response?.data?.message ||
            "User created successfully."
        );
      }

      closeForm();
      if (isAdmin) await loadUsers();
    } catch (err) {
      console.error("handleSubmit error:", err);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save user."
      );
    } finally {
      setSaving(false);
    }
  }

  /* =======================================================
     ACTIVATE / DEACTIVATE
  ======================================================= */

  async function toggleUserStatus(user) {
    const nextStatus = !Boolean(
      user.isActive
    );

    const actionText = nextStatus
      ? "activate"
      : "deactivate";

    const isCurrentUser =
      Number(user.id) ===
      Number(currentUser?.id);

    if (
      isCurrentUser &&
      !nextStatus
    ) {
      setError(
        "You cannot deactivate your own account."
      );
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${actionText} ${user.firstName} ${user.lastName}?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await updateUser(
        user.id,
        {
          isActive: nextStatus
        }
      );

      setSuccess(
        response?.message ||
          response?.data?.message ||
          `User ${
            nextStatus
              ? "activated"
              : "deactivated"
          } successfully.`
      );

      await loadUsers();
    } catch (err) {
      console.error(
        "toggleUserStatus error:",
        err
      );

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to update user status."
      );
    } finally {
      setSaving(false);
    }
  }

  /* =======================================================
     FILTERING
  ======================================================= */

  const filteredUsers = useMemo(() => {
    const searchText =
      search.trim().toLowerCase();

    return users.filter((user) => {
      const fullName =
        `${user.firstName || ""} ${
          user.middleName || ""
        } ${user.lastName || ""}`.toLowerCase();

      const email =
        String(
          user.email || ""
        ).toLowerCase();

      const matchesSearch =
        !searchText ||
        fullName.includes(searchText) ||
        email.includes(searchText);

      const matchesRole =
        !roleFilter ||
        user.role === roleFilter;

      const matchesStatus =
        !statusFilter ||
        (statusFilter === "ACTIVE" &&
          user.isActive === true) ||
        (statusFilter === "INACTIVE" &&
          user.isActive === false);

      return (
        matchesSearch &&
        matchesRole &&
        matchesStatus
      );
    });
  }, [
    users,
    search,
    roleFilter,
    statusFilter
  ]);

  const userPagination = usePagination(
    filteredUsers,
    [search, roleFilter, statusFilter].join("|")
  );

  /* =======================================================
     STATISTICS
  ======================================================= */

  const statistics = useMemo(() => {
    return {
      total: users.length,

      active: users.filter(
        (user) =>
          user.isActive === true
      ).length,

      inactive: users.filter(
        (user) =>
          user.isActive === false
      ).length,

      admins: users.filter(
        (user) =>
          user.role === "ADMIN"
      ).length,

      faculty: users.filter(
        (user) =>
          user.role === "LECTURE"
      ).length,

      students: users.filter(
        (user) =>
          user.role === "STUDENT"
      ).length,

      registrars: users.filter(
        (user) =>
          user.role === "REGISTRAR"
      ).length,

      departmentHeads: users.filter(
        (user) =>
          user.role === "DEPARTMENT_HEAD"
      ).length,

      colleges: users.filter(
        (user) =>
          user.role === "COLLEAGUE_DEAN"
      ).length
    };
  }, [users]);

  /* =======================================================
     HELPERS
  ======================================================= */

  function formatRole(role) {
    if (String(role || "").toUpperCase() === "COLLEAGUE_DEAN") {
      return "COLLEAGUE DEAN";
    }
    if (String(role || "").toUpperCase() === "LECTURE") {
      return "Lecturer";
    }
    return String(role || "")
      .replace(/_/g, " ")
      .replace(
        /\b\w/g,
        (letter) =>
          letter.toUpperCase()
      );
  }

  function getRoleDescription(role) {
    switch (role) {
      case "ADMIN":
        return "Manage system users and administrative configuration.";

      case "REGISTRAR":
        return "Manage student records, registration, grades, and transcripts.";

      case "DEPARTMENT_HEAD":
        return "Lead academic activities for an active department. Only one Department Head may be assigned per department; reassignment remains in the College workflow.";

      case "COLLEAGUE_DEAN":
        return "Manage Department Head assignments for departments in the assigned college.";

      case "LECTURE":
        return "Manage assigned courses and enter student grades.";

      case "STUDENT":
        return "View profile, register courses, grades, and transcript.";

      default:
        return "System user.";
    }
  }

  function isCurrentUser(user) {
    return (
      Number(user.id) ===
      Number(currentUser?.id)
    );
  }

  const departmentRequiredRoles = [
    "LECTURE",
    "DEPARTMENT_HEAD"
  ];

  /* =======================================================
     LOADING
  ======================================================= */

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingSpinner}>
            ⏳
          </div>

          <strong>
            Loading users...
          </strong>

          <span>
            Please wait while system accounts are loaded.
          </span>
        </div>
      </div>
    );
  }

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div style={styles.page}>
      {/* PAGE HEADER */}

      <div style={styles.headerRow}>
        <div>
          <div style={styles.breadcrumb}>
            {isRegistrar ? "Administration / Create User" : "Administration / Users"}
          </div>

          <h1 style={styles.title}>
            {isRegistrar ? "Create User" : "User Management"}
          </h1>

          <p style={styles.subtitle}>
            {isRegistrar
              ? "Create Department Head, Lecturer, and Student accounts. Existing account records and user administration are not available in this workflow."
              : "Manage SIMS accounts, roles, access status, and user administration."}
          </p>
        </div>

        <button
          type="button"
          style={styles.primaryButton}
          onClick={openCreateForm}
          disabled={saving}
          aria-expanded={showForm}
          aria-controls="user-editor"
        >
          {showForm && !editingUserId ? "Add User Form Open" : isRegistrar ? "+ Create User" : "+ Add User"}
        </button>
      </div>

      {/* MESSAGES */}

      {error && (
        <div style={styles.errorBox} role="alert" aria-live="assertive">
          <strong>
            Error
          </strong>

          <span>
            {error}
          </span>

          <button
            type="button"
            style={styles.messageCloseButton}
            onClick={() =>
              setError("")
            }
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div style={styles.successBox} role="status" aria-live="polite">
          <strong>
            Success
          </strong>

          <span>
            {success}
          </span>

          <button
            type="button"
            style={styles.messageCloseButton}
            onClick={() =>
              setSuccess("")
            }
          >
            ×
          </button>
        </div>
      )}

      {/* STATISTICS */}

      {isAdmin && <div style={styles.statsGrid}>
        <StatCard
          label="Total Users"
          value={statistics.total}
          description="All system accounts"
        />

        <StatCard
          label="Active"
          value={statistics.active}
          description="Currently enabled"
        />

        <StatCard
          label="Inactive"
          value={statistics.inactive}
          description="Currently disabled"
        />

        <StatCard
          label="Administrators"
          value={statistics.admins}
          description="Administrative accounts"
        />

        <StatCard
          label="Lecturers"
          value={statistics.faculty}
          description="Teaching accounts"
        />

        <StatCard
          label="Students"
          value={statistics.students}
          description="Student accounts"
        />
      </div>
      }

      {/* CREATE / EDIT FORM */}

      {showForm && (
        <section
          id="user-editor"
          ref={formSectionRef}
          style={{ ...styles.card, ...styles.formCard }}
          aria-labelledby="user-editor-title"
          tabIndex={-1}
        >
          <div style={styles.cardHeader}>
            <div>
              <h2 id="user-editor-title" style={styles.sectionTitle}>
                {editingUserId
                  ? "Edit User"
                  : "Create New User"}
              </h2>

              <p style={styles.sectionSubtitle}>
                {editingUserId
                  ? "Update account information, role, or password."
                  : "Complete the required fields below, then choose Create User to add this account."}
              </p>
              {!editingUserId && (
                <p style={styles.formHint}>Required fields are marked with *. The form is open and ready for input.</p>
              )}
            </div>

            <button
              type="button"
              style={styles.closeButton}
              aria-label="Close user form"
              title="Close form"
              onClick={closeForm}
              disabled={saving}
            >
              ×
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            style={styles.form}
          >
            {/* BASIC USER INFORMATION */}

            <div style={styles.formGroup}>
              <label style={styles.label}>
                First Name *
              </label>

              <input
                name="firstName"
                ref={firstNameInputRef}
                required
                value={form.firstName}
                onChange={handleInputChange}
                style={styles.input}
                placeholder="Enter first name"
                autoComplete="given-name"
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Middle Name
              </label>

              <input
                name="middleName"
                value={form.middleName}
                onChange={handleInputChange}
                style={styles.input}
                placeholder="Enter middle name (optional)"
                autoComplete="additional-name"
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Last Name *
              </label>

              <input
                name="lastName"
                required
                value={form.lastName}
                onChange={handleInputChange}
                style={styles.input}
                placeholder="Enter last name"
                autoComplete="family-name"
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Email Address *
              </label>

              <input
                type="email"
                name="email"
                pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                required
                value={form.email}
                onChange={handleInputChange}
                style={styles.input}
                placeholder="user@gmail.com"
                autoComplete="email"
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Role *
              </label>

              <select
                name="role"
                value={form.role}
                onChange={handleInputChange}
                style={styles.input}
              >
                {(editingUserId
                  ? ROLES.filter((role) => form.role === "DEPARTMENT_HEAD" ? role === "DEPARTMENT_HEAD" : role !== "DEPARTMENT_HEAD")
                  : creatableRoles).map((role) => (
                  <option
                    key={role}
                    value={role}
                  >
                    {formatRole(role)}
                  </option>
                ))}
              </select>

              <small style={styles.helpText}>
                {getRoleDescription(form.role)}
              </small>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Department
                {departmentRequiredRoles.includes(
                  form.role
                )
                  ? " *"
                  : ""}
              </label>

              <select
                name="departmentId"
                value={form.departmentId}
                onChange={handleInputChange}
                style={styles.input}
              >
                <option value="">
                  — None —
                </option>

                {departments.filter((dept) => form.role !== "DEPARTMENT_HEAD" || dept.status === "ACTIVE").map((dept) => (
                  <option
                    key={dept.id}
                    value={dept.id}
                  >
                    {dept.name}
                    {dept.code
                      ? ` (${dept.code})`
                      : ""}
                  </option>
                ))}
              </select>

              {departmentRequiredRoles.includes(
                form.role
              ) && (
                <small style={styles.helpText}>
                  Department is required for{" "}
                  {formatRole(form.role)}.
                </small>
              )}
            </div>

            {form.role === "DEPARTMENT_HEAD" && !editingUserId && (
              <div style={styles.formGroup}>
                <label style={styles.label}>Faculty Staff ID *</label>
                <input
                  name="staffId"
                  required
                  maxLength={30}
                  value={form.staffId}
                  onChange={handleInputChange}
                  style={styles.input}
                  placeholder="Enter the faculty staff ID"
                  autoComplete="off"
                />
                <small style={styles.helpText}>
                  The College reassignment workflow treats a Department Head as Faculty when unassigned, so this faculty identity is required.
                </small>
              </div>
            )}

            {form.role === "COLLEAGUE_DEAN" && (
              <div style={styles.formGroup}>
                <label style={styles.label}>College *</label>
                <select name="collegeId" value={form.collegeId} onChange={handleInputChange} style={styles.input}>
                  <option value="">— Choose College —</option>
                  {colleges.filter((college) => college.status !== "INACTIVE").map((college) => (
                    <option key={college.id} value={college.id}>{college.name}{college.code ? ` (${college.code})` : ""}</option>
                  ))}
                </select>
                <small style={styles.helpText}>This College account can manage Department Head assignments only for its linked college.</small>
              </div>
            )}

            <div
              style={{
                ...styles.formGroup,
                gridColumn: "1 / -1"
              }}
            >
              <label style={styles.label}>
                {editingUserId
                  ? "New Password (optional)"
                  : "Password *"}
              </label>

              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleInputChange}
                style={styles.input}
                placeholder={
                  editingUserId
                    ? "Leave blank to keep current password"
                    : "Minimum 8 characters"
                }
                autoComplete="new-password"
              />

              <small style={styles.helpText}>
                {editingUserId
                  ? "Leave blank when the password does not need to change."
                  : "Password must contain at least 8 characters."}
              </small>
            </div>

            {/* STUDENT-SPECIFIC FIELDS */}

            {form.role === "STUDENT" && (
              <>
                <div
                  style={{
                    gridColumn: "1 / -1",
                    marginTop: "10px",
                    paddingTop: "16px",
                    borderTop:
                      "1px solid #e5e7eb"
                  }}
                >
                  <h3
                    style={
                      styles.subsectionTitle
                    }
                  >
                    Student Information
                  </h3>

                  <p
                    style={
                      styles.subsectionSubtitle
                    }
                  >
                    Additional information required
                    for student accounts.
                  </p>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Student ID
                  </label>

                  <input
                    name="studentId"
                    value={form.studentId}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="Auto-generated if empty"
                  />

                  <small style={styles.helpText}>
                    Leave blank to auto-generate.
                  </small>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Date of Birth
                  </label>

                  <input
                    type="date"
                    name="dateOfBirth"
                    value={form.dateOfBirth}
                    onChange={handleInputChange}
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Gender
                  </label>

                  <select
                    name="gender"
                    value={form.gender}
                    onChange={handleInputChange}
                    style={styles.input}
                  >
                    <option value="">
                      — Select —
                    </option>

                    {GENDERS.map((g) => (
                      <option
                        key={g}
                        value={g}
                      >
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Phone
                  </label>

                  <input
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="0911 234 567 or +251 911 234 567"
                  />
                  <small style={{ display: "block", marginTop: 5, color: "#64748b" }}>
                    Ethiopian mobile numbers: 09 or 07 locally, or +2519 / +2517 internationally.
                  </small>
                </div>

                <div
                  style={{
                    ...styles.formGroup,
                    gridColumn: "1 / -1"
                  }}
                >
                  <label style={styles.label}>
                    Address
                  </label>

                  <input
                    name="address"
                    value={form.address}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="Enter address"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Enrollment Date
                  </label>

                  <input
                    type="date"
                    name="enrollmentDate"
                    value={form.enrollmentDate}
                    onChange={handleInputChange}
                    style={styles.input}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Student Status
                  </label>

                  <select
                    name="studentStatus"
                    value={form.studentStatus}
                    onChange={handleInputChange}
                    style={styles.input}
                  >
                    {STUDENT_STATUSES.map((s) => (
                      <option
                        key={s}
                        value={s}
                      >
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Program ID
                  </label>

                  <input
                    type="number"
                    name="programId"
                    value={form.programId}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="Optional"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Curriculum ID
                  </label>

                  <input
                    type="number"
                    name="curriculumId"
                    value={form.curriculumId}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="Optional"
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Year Level
                  </label>

                  <input
                    type="number"
                    name="yearLevel"
                    value={form.yearLevel}
                    onChange={handleInputChange}
                    style={styles.input}
                    placeholder="1 - 10"
                    min="1"
                    max="10"
                  />
                </div>
              </>
            )}

            <div style={styles.formActions}>
              <button
                type="submit"
                style={styles.primaryButton}
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingUserId
                  ? "Update User"
                  : "Create User"}
              </button>

              <button
                type="button"
                style={styles.secondaryButton}
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {isAdmin && <>
      {/* USER TABLE */}

      <div style={styles.card}>
        <div style={styles.filterHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              System Users
            </h2>

            <p style={styles.sectionSubtitle}>
              Showing{" "}
              <strong>
                {filteredUsers.length}
              </strong>{" "}
              of{" "}
              <strong>
                {users.length}
              </strong>{" "}
              user accounts.
            </p>
          </div>

          <button
            type="button"
            style={styles.refreshButton}
            onClick={refreshUsers}
            disabled={saving || loading || refreshing}
            title="Reload the user list from the server"
          >
            {refreshing ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {/* FILTERS */}

        <div style={styles.filterRow}>
          <input
            type="text"
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value
              )
            }
            placeholder="Search by name or email..."
            style={styles.searchInput}
          />

          <select
            value={roleFilter}
            onChange={(event) =>
              setRoleFilter(
                event.target.value
              )
            }
            style={styles.filterSelect}
          >
            <option value="">
              All Roles
            </option>

            {ROLES.map((role) => (
              <option
                key={role}
                value={role}
              >
                {formatRole(role)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value
              )
            }
            style={styles.filterSelect}
          >
            <option value="">
              All Statuses
            </option>

            <option value="ACTIVE">
              Active
            </option>

            <option value="INACTIVE">
              Inactive
            </option>
          </select>

          <button
            type="button"
            style={styles.secondaryButton}
            onClick={() => {
              setSearch("");
              setRoleFilter("");
              setStatusFilter("");
              setError("");
              setSuccess("Search and filters cleared.");
            }}
          >
            Clear Filters
          </button>
        </div>

        {filteredUsers.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              ◌
            </div>

            <strong>
              No users found
            </strong>

            <span>
              No accounts match the current search
              and filter criteria.
            </span>
          </div>
        ) : (
          <>
<div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    ID
                  </th>

                  <th style={styles.th}>
                    User
                  </th>

                  <th style={styles.th}>
                    Email
                  </th>

                  <th style={styles.th}>
                    Role
                  </th>

                  <th style={styles.th}>
                    Department
                  </th>

                  <th style={styles.th}>
                    Status
                  </th>

                  <th style={styles.th}>
                    Created
                  </th>

                  <th style={styles.th}>
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {userPagination.visibleItems.map(
                  (user) => {
                    const current =
                      isCurrentUser(user);

                    return (
                      <tr
                        key={user.id}
                        style={
                          current
                            ? styles.currentRow
                            : undefined
                        }
                      >
                        <td style={styles.td}>
                          <span
                            style={
                              styles.idBadge
                            }
                          >
                            #{user.id}
                          </span>
                        </td>

                        <td style={styles.td}>
                          <div
                            style={
                              styles.userCell
                            }
                          >
                            <div
                              style={
                                styles.avatar
                              }
                            >
                              {String(
                                user.firstName ||
                                  "U"
                              )
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div>
                              <strong>
                                {user.firstName}{" "}
                                {user.middleName
                                  ? `${user.middleName} `
                                  : ""}
                                {user.lastName}
                              </strong>

                              {user.student
                                ?.studentId && (
                                <span
                                  style={
                                    styles.studentIdLabel
                                  }
                                >
                                  {
                                    user.student
                                      .studentId
                                  }
                                </span>
                              )}

                              {current && (
                                <span
                                  style={
                                    styles.currentUserLabel
                                  }
                                >
                                  Current Account
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td style={styles.td}>
                          {user.email}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              styles.roleBadge
                            }
                          >
                            {formatRole(
                              user.role
                            )}
                          </span>
                        </td>

                        <td style={styles.td}>
                          {user.department
                            ?.name || "—"}
                        </td>

                        <td style={styles.td}>
                          <span
                            style={
                              user.isActive
                                ? styles.activeBadge
                                : styles.inactiveBadge
                            }
                          >
                            <span>
                              ●
                            </span>{" "}
                            {user.isActive
                              ? "ACTIVE"
                              : "INACTIVE"}
                          </span>
                        </td>

                        <td style={styles.td}>
                          {user.createdAt
                            ? new Date(
                                user.createdAt
                              ).toLocaleDateString()
                            : "—"}
                        </td>

                        <td style={styles.td}>
                          <div
                            style={
                              styles.actionGroup
                            }
                          >
                            <button
                              type="button"
                              style={
                                styles.editButton
                              }
                              onClick={() =>
                                openEditForm(
                                  user
                                )
                              }
                              disabled={saving}
                              title={`Edit ${user.firstName || "user"} ${user.lastName || ""}`}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              style={
                                user.isActive
                                  ? styles.deactivateButton
                                  : styles.activateButton
                              }
                              onClick={() =>
                                toggleUserStatus(
                                  user
                                )
                              }
                              disabled={
                                saving ||
                                current
                              }
                              title={
                                current
                                  ? "You cannot deactivate your own account."
                                  : `${user.isActive ? "Deactivate" : "Activate"} ${user.firstName || "user"} ${user.lastName || ""}`
                              }
                            >
                              {user.isActive
                                ? "Deactivate"
                                : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
          <Pagination {...userPagination} />
        </>
)}
      </div>

      {/* ROLE INFORMATION */}

      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              SIMS User Roles
            </h2>

            <p style={styles.sectionSubtitle}>
              Roles available in the Student
              Information Management System.
            </p>
          </div>
        </div>

        <div style={styles.rolesGrid}>
          {ROLES.map((role) => (
            <div
              key={role}
              style={styles.roleInfo}
            >
              <div
                style={styles.roleInfoHeader}
              >
                <span
                  style={styles.roleIcon}
                >
                  {getRoleIcon(role)}
                </span>

                <strong>
                  {formatRole(role)}
                </strong>
              </div>

              <span
                style={styles.roleDescription}
              >
                {getRoleDescription(role)}
              </span>

              <span
                style={styles.roleCount}
              >
                {
                  users.filter(
                    (user) =>
                      user.role === role
                  ).length
                }{" "}
                account
                {
                  users.filter(
                    (user) =>
                      user.role === role
                  ).length === 1
                    ? ""
                    : "s"
                }
              </span>
            </div>
          ))}
        </div>
      </div>
      </>}
    </div>
  );
}

/* =========================================================
   ROLE ICON
========================================================= */

function getRoleIcon(role) {
  switch (role) {
    case "ADMIN":
      return "A";

    case "REGISTRAR":
      return "R";

    case "DEPARTMENT_HEAD":
      return "D";

    case "LECTURE":
      return "F";

    case "STUDENT":
      return "S";

    case "COLLEAGUE_DEAN":
      return "C";

    default:
      return "U";
  }
}

/* =========================================================
   STAT CARD
========================================================= */

function StatCard({
  label,
  value,
  description
}) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statTop}>
        <span style={styles.statLabel}>
          {label}
        </span>

        <span style={styles.statDot}>
          •
        </span>
      </div>

      <strong style={styles.statValue}>
        {value}
      </strong>

      <span style={styles.statDescription}>
        {description}
      </span>
    </div>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = {
  page: {
    padding: "28px",
    maxWidth: "1500px",
    margin: "0 auto",
    boxSizing: "border-box"
  },

  breadcrumb: {
    fontSize: "12px",
    color: "#6b7280",
    marginBottom: "7px",
    fontWeight: "600"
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
    lineHeight: 1.2,
    color: "#111827",
    fontWeight: "700"
  },

  subtitle: {
    marginTop: "8px",
    marginBottom: 0,
    color: "#6b7280",
    fontSize: "15px",
    lineHeight: 1.5
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow:
      "0 2px 10px rgba(0,0,0,0.035)"
  },

  formCard: {
    border: "1px solid #93c5fd",
    background: "linear-gradient(180deg, #f8fbff 0%, #ffffff 115px)",
    boxShadow: "0 8px 24px rgba(37, 99, 235, 0.09)",
    scrollMarginTop: "24px"
  },
  formHint: {
    margin: "8px 0 0",
    color: "#1d4ed8",
    fontSize: "12px",
    fontWeight: "600"
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "20px"
  },

  sectionTitle: {
    margin: 0,
    fontSize: "20px",
    color: "#111827",
    fontWeight: "700"
  },

  sectionSubtitle: {
    margin: "6px 0 0",
    color: "#6b7280",
    fontSize: "13px",
    lineHeight: 1.5
  },

  subsectionTitle: {
    margin: 0,
    fontSize: "16px",
    color: "#1f2937",
    fontWeight: "700"
  },

  subsectionSubtitle: {
    margin: "5px 0 0",
    color: "#6b7280",
    fontSize: "12px",
    lineHeight: 1.5
  },

  primaryButton: {
    background: "#2563eb",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    padding: "12px 18px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },

  secondaryButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    padding: "11px 16px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },

  refreshButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    padding: "9px 13px",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer"
  },

  closeButton: {
    border: "none",
    background: "transparent",
    color: "#6b7280",
    fontSize: "25px",
    cursor: "pointer",
    lineHeight: 1
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "15px",
    marginBottom: "20px"
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "18px",
    minHeight: "115px",
    boxSizing: "border-box"
  },

  statTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },

  statLabel: {
    color: "#6b7280",
    fontSize: "13px",
    fontWeight: "600"
  },

  statDot: {
    color: "#9ca3af",
    fontSize: "20px"
  },

  statValue: {
    display: "block",
    color: "#111827",
    fontSize: "29px",
    lineHeight: 1.2,
    marginTop: "12px"
  },

  statDescription: {
    display: "block",
    color: "#9ca3af",
    fontSize: "12px",
    marginTop: "5px"
  },

  form: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(220px, 1fr))",
    gap: "18px"
  },

  formGroup: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0
  },

  label: {
    marginBottom: "7px",
    color: "#374151",
    fontSize: "13px",
    fontWeight: "600"
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    fontSize: "14px",
    outline: "none"
  },

  helpText: {
    marginTop: "6px",
    color: "#6b7280",
    fontSize: "12px"
  },

  formActions: {
    gridColumn: "1 / -1",
    display: "flex",
    gap: "10px",
    marginTop: "3px"
  },

  errorBox: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "12px 40px 12px 14px",
    borderRadius: "8px",
    marginBottom: "18px",
    fontSize: "14px"
  },

  successBox: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#15803d",
    padding: "12px 40px 12px 14px",
    borderRadius: "8px",
    marginBottom: "18px",
    fontSize: "14px"
  },

  messageCloseButton: {
    position: "absolute",
    right: "12px",
    top: "8px",
    border: "none",
    background: "transparent",
    color: "inherit",
    fontSize: "21px",
    cursor: "pointer"
  },

  filterHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "18px",
    flexWrap: "wrap"
  },

  filterRow: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    flexWrap: "wrap"
  },

  searchInput: {
    flex: "1 1 300px",
    minWidth: "240px",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px",
    boxSizing: "border-box"
  },

  filterSelect: {
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    minWidth: "150px",
    fontSize: "14px"
  },

  tableWrapper: {
    overflowX: "auto",
    border: "1px solid #e5e7eb",
    borderRadius: "9px"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1180px"
  },

  th: {
    textAlign: "left",
    padding: "13px",
    background: "#f9fafb",
    borderBottom:
      "1px solid #e5e7eb",
    color: "#374151",
    fontSize: "12px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  td: {
    padding: "13px",
    borderBottom:
      "1px solid #f3f4f6",
    color: "#374151",
    fontSize: "14px",
    verticalAlign: "middle"
  },

  currentRow: {
    background: "#f8fbff"
  },

  idBadge: {
    display: "inline-block",
    padding: "4px 8px",
    borderRadius: "6px",
    background: "#f3f4f6",
    color: "#4b5563",
    fontSize: "11px",
    fontWeight: "700"
  },

  userCell: {
    display: "flex",
    alignItems: "center",
    gap: "10px"
  },

  avatar: {
    width: "34px",
    height: "34px",
    borderRadius: "50%",
    background: "#eff6ff",
    color: "#1d4ed8",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "700",
    fontSize: "13px",
    flexShrink: 0
  },

  currentUserLabel: {
    display: "block",
    color: "#2563eb",
    fontSize: "10px",
    marginTop: "3px",
    fontWeight: "600"
  },

  studentIdLabel: {
    display: "block",
    color: "#6b7280",
    fontSize: "11px",
    marginTop: "3px",
    fontWeight: "600"
  },

  roleBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "14px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "11px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  activeBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "5px 9px",
    borderRadius: "14px",
    background: "#ecfdf5",
    color: "#047857",
    fontSize: "11px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  inactiveBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "5px 9px",
    borderRadius: "14px",
    background: "#fef2f2",
    color: "#b91c1c",
    fontSize: "11px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  actionGroup: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap"
  },

  editButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer"
  },

  deactivateButton: {
    background: "#fff7ed",
    color: "#c2410c",
    border: "1px solid #fed7aa",
    borderRadius: "7px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer"
  },

  activateButton: {
    background: "#f0fdf4",
    color: "#15803d",
    border: "1px solid #bbf7d0",
    borderRadius: "7px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer"
  },

  rolesGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(230px, 1fr))",
    gap: "12px"
  },

  roleInfo: {
    display: "flex",
    flexDirection: "column",
    gap: "9px",
    padding: "15px",
    background: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: "9px"
  },

  roleInfoHeader: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    color: "#111827"
  },

  roleIcon: {
    width: "28px",
    height: "28px",
    borderRadius: "7px",
    background: "#eff6ff",
    color: "#2563eb",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    fontWeight: "800"
  },

  roleDescription: {
    color: "#6b7280",
    fontSize: "12px",
    lineHeight: 1.5
  },

  roleCount: {
    color: "#9ca3af",
    fontSize: "11px",
    fontWeight: "600"
  },

  emptyState: {
    padding: "45px 20px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    color: "#6b7280",
    background: "#f9fafb",
    borderRadius: "8px"
  },

  emptyIcon: {
    fontSize: "32px",
    color: "#9ca3af",
    marginBottom: "3px"
  },

  loadingCard: {
    minHeight: "220px",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "35px",
    textAlign: "center",
    color: "#6b7280",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px"
  },

  loadingSpinner: {
    fontSize: "28px",
    color: "#2563eb",
    marginBottom: "5px"
  }
};

export default Users;
