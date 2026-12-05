import { useEffect, useMemo, useState } from "react";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getColleges,
} from "../services/api";
import { normalizeEthiopianContactPhone } from "../utils/ethiopianValidation";
import {
  GMAIL_EMAIL_MESSAGE,
  isValidGmailEmail,
} from "../utils/emailValidation";

/* =========================================================
   EMPTY FORM
========================================================= */

const EMPTY_FORM = {
  code: "",
  name: "",
  program: "",
  officeLocation: "",
  phone: "",
  email: "",
  description: "",
  status: "ACTIVE",
  collegeId: "",
  durationYears: "4",
};

/* =========================================================
   DEPARTMENTS PAGE
========================================================= */

function Departments() {
  /* -------------------------------------------------------
     STATE
  ------------------------------------------------------- */

  const [departments, setDepartments] = useState([]);
  const [colleges, setColleges] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [collegeFilter, setCollegeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  /* -------------------------------------------------------
     LOAD ON MOUNT
  ------------------------------------------------------- */

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    try {
      setLoading(true);
      setError("");

      const [deptRes, collegeRes] = await Promise.all([
        getDepartments(),
        getColleges().catch(() => ({ colleges: [] })),
      ]);

      const deptList = Array.isArray(deptRes)
        ? deptRes
        : deptRes?.departments ||
          deptRes?.data?.departments ||
          [];

      const collegeList = Array.isArray(collegeRes)
        ? collegeRes
        : collegeRes?.colleges ||
          collegeRes?.data?.colleges ||
          [];

      setDepartments(
        Array.isArray(deptList) ? deptList : []
      );

      setColleges(
        Array.isArray(collegeList) ? collegeList : []
      );
    } catch (err) {
      console.error("loadAll error:", err);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load departments."
      );
    } finally {
      setLoading(false);
    }
  }

  /* -------------------------------------------------------
     FORM HELPERS
  ------------------------------------------------------- */

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]:
        name === "code"
          ? value.toUpperCase()
          : value,
    }));
  }

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEdit(department) {
    setEditingId(department.id);

    setForm({
      code: department.code || "",
      name: department.name || "",
      program: department.program || "",
      officeLocation: department.officeLocation || "",
      phone: department.phone || "",
      email: department.email || "",
      description: department.description || "",
      status: department.status || "ACTIVE",
      durationYears: String(department.durationYears || 4),
      collegeId:
        department.collegeId !== undefined &&
        department.collegeId !== null
          ? String(department.collegeId)
          : "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  /* -------------------------------------------------------
     SUBMIT
  ------------------------------------------------------- */

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.name.trim()) {
      setError("Department name is required.");
      return;
    }

    if (!form.code.trim()) {
      setError("Department code is required.");
      return;
    }

    if (!form.collegeId) {
      setError("Please select a college.");
      return;
    }

    const durationYears = Number(form.durationYears);
    if (!Number.isInteger(durationYears) || durationYears < 1 || durationYears > 10) {
      setError("Department duration must be a whole number from 1 to 10 years.");
      return;
    }

    if (form.email.trim() && !isValidGmailEmail(form.email)) {
      setError(GMAIL_EMAIL_MESSAGE);
      return;
    }

    const normalizedOfficePhone = normalizeEthiopianContactPhone(form.phone);
    if (form.phone.trim() && !normalizedOfficePhone) {
      setError("Enter a valid Ethiopian office phone: mobile 0911 234 567 / 0711 234 567 or landline 0111 234 567; international format starts with +251.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        program: form.program.trim() || null,
        officeLocation:
          form.officeLocation.trim() || null,
        phone: normalizedOfficePhone || null,
        email: form.email.trim() || null,
        description:
          form.description.trim() || null,
        status: form.status,
        collegeId: Number(form.collegeId),
        durationYears,
      };

      if (editingId) {
        const response = await updateDepartment(
          editingId,
          payload
        );

        setSuccess(
          response?.message ||
            response?.data?.message ||
            "Department updated successfully."
        );
      } else {
        const response = await createDepartment(
          payload
        );

        setSuccess(
          response?.message ||
            response?.data?.message ||
            "Department created successfully."
        );
      }

      // Notify Users.jsx (and others) that departments changed
      window.dispatchEvent(
        new Event("sims-departments-changed")
      );

      closeForm();
      await loadAll();
    } catch (err) {
      console.error("handleSubmit error:", err);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save department."
      );
    } finally {
      setSaving(false);
    }
  }

  /* -------------------------------------------------------
     DELETE
  ------------------------------------------------------- */

  async function handleDelete(department) {
    const confirmed = window.confirm(
      `Delete department "${department.name}"?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await deleteDepartment(department.id);

      setSuccess(
        "Department deleted successfully."
      );

      window.dispatchEvent(
        new Event("sims-departments-changed")
      );

      await loadAll();
    } catch (err) {
      console.error("handleDelete error:", err);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to delete department."
      );
    } finally {
      setSaving(false);
    }
  }

  /* -------------------------------------------------------
     FILTER
  ------------------------------------------------------- */

  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();

    return departments.filter((d) => {
      const matchesSearch =
        !text ||
        String(d.name || "")
          .toLowerCase()
          .includes(text) ||
        String(d.code || "")
          .toLowerCase()
          .includes(text);

      const matchesCollege =
        !collegeFilter ||
        String(d.collegeId) ===
          String(collegeFilter);

      const matchesStatus =
        !statusFilter || d.status === statusFilter;

      return (
        matchesSearch &&
        matchesCollege &&
        matchesStatus
      );
    });
  }, [
    departments,
    search,
    collegeFilter,
    statusFilter,
  ]);

  const departmentPagination = usePagination(
    filtered,
    [search, collegeFilter, statusFilter].join("|")
  );

  /* -------------------------------------------------------
     COLLEGE NAME HELPER
  ------------------------------------------------------- */

  function getCollegeName(collegeId) {
    const college = colleges.find(
      (c) => Number(c.id) === Number(collegeId)
    );

    return college
      ? `${college.name} (${college.code})`
      : "—";
  }

  /* -------------------------------------------------------
     LOADING STATE
  ------------------------------------------------------- */

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <strong>Loading departments...</strong>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------
     UI
  ------------------------------------------------------- */

  return (
    <div style={styles.page}>
      {/* PAGE HEADER */}

      <div style={styles.headerRow}>
        <div>
          <div style={styles.breadcrumb}>
            Administration / Departments
          </div>

          <h1 style={styles.title}>Departments</h1>

          <p style={styles.subtitle}>
            Manage university departments. Each department
            belongs to one college.
          </p>
        </div>

        <button
          type="button"
          style={styles.primaryButton}
          onClick={openCreate}
          disabled={saving}
        >
          + Add Department
        </button>
      </div>

      {/* MESSAGES */}

      {error && (
        <div style={styles.errorBox}>
          <strong>Error</strong>
          <span>{error}</span>
          <button
            type="button"
            style={styles.closeMsg}
            onClick={() => setError("")}
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div style={styles.successBox}>
          <strong>Success</strong>
          <span>{success}</span>
          <button
            type="button"
            style={styles.closeMsg}
            onClick={() => setSuccess("")}
          >
            ×
          </button>
        </div>
      )}

      {/* CREATE / EDIT FORM */}

      {showForm && (
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                {editingId
                  ? "Edit Department"
                  : "Create Department"}
              </h2>

              <p style={styles.sectionSubtitle}>
                {editingId
                  ? "Update department information."
                  : "Add a new department to the system."}
              </p>
            </div>

            <button
              type="button"
              style={styles.closeButton}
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
            {/* COLLEGE */}

            <div style={styles.formGroup}>
              <label style={styles.label}>
                College *
              </label>

              <select
                name="collegeId"
                value={form.collegeId}
                onChange={handleChange}
                style={styles.input}
              >
                <option value="">
                  — Select College —
                </option>

                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>

              {colleges.length === 0 && (
                <small style={styles.helpText}>
                  No colleges available. Create one in
                  Academic Structure first.
                </small>
              )}
            </div>

            {/* CODE */}

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Department Code *
              </label>

              <input
                name="code"
                value={form.code}
                onChange={handleChange}
                style={styles.input}
                placeholder="e.g., SE, CS, IT"
              />
            </div>

            {/* NAME */}

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Department Name *
              </label>

              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                style={styles.input}
                placeholder="e.g., Software Engineering"
              />
            </div>

            {/* PROGRAM */}

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Program
              </label>

              <input
                name="program"
                value={form.program}
                onChange={handleChange}
                style={styles.input}
                maxLength={200}
                placeholder="e.g., Bachelor of Science in Software Engineering"
              />

              <small style={styles.helpText}>
                Students assigned to this department inherit this configured program name.
              </small>
            </div>

            {/* OFFICE */}

            <div style={styles.formGroup}>
              <label style={styles.label} htmlFor="department-duration-years">
                Program duration (years) *
              </label>
              <input
                id="department-duration-years"
                type="number"
                name="durationYears"
                min="1"
                max="10"
                step="1"
                required
                value={form.durationYears}
                onChange={handleChange}
                style={styles.input}
              />
              <small style={styles.helpText}>
                Sets the department's maximum year level and the default duration for programs created in it.
              </small>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Office Location
              </label>

              <input
                name="officeLocation"
                value={form.officeLocation}
                onChange={handleChange}
                style={styles.input}
                placeholder="Optional"
              />
            </div>

            {/* PHONE */}

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Phone
              </label>

              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                style={styles.input}
                placeholder="0111 234 567 or +251 11 123 4567"
              />
              <small style={{ display: "block", marginTop: 5, color: "#64748b" }}>
                Ethiopian mobile or office landline; a +251 international format is also accepted.
              </small>
            </div>

            {/* EMAIL */}

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Email
              </label>

              <input
                type="email"
                name="email"
                pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                value={form.email}
                onChange={handleChange}
                style={styles.input}
                placeholder="Optional"
              />
            </div>

            {/* STATUS */}

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Status
              </label>

              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                style={styles.input}
              >
                <option value="ACTIVE">
                  Active
                </option>

                <option value="INACTIVE">
                  Inactive
                </option>
              </select>
            </div>

            {/* DESCRIPTION */}

            <div
              style={{
                ...styles.formGroup,
                gridColumn: "1 / -1",
              }}
            >
              <label style={styles.label}>
                Description
              </label>

              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={3}
                style={{
                  ...styles.input,
                  resize: "vertical",
                }}
                placeholder="Optional"
              />
            </div>

            {/* ACTIONS */}

            <div style={styles.formActions}>
              <button
                type="submit"
                style={styles.primaryButton}
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Department"
                  : "Create Department"}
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
        </div>
      )}

      {/* LIST */}

      <div style={styles.card}>
        <div style={styles.filterHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Departments List
            </h2>

            <p style={styles.sectionSubtitle}>
              Showing{" "}
              <strong>{filtered.length}</strong> of{" "}
              <strong>{departments.length}</strong>{" "}
              departments.
            </p>
          </div>

          <button
            type="button"
            style={styles.refreshButton}
            onClick={loadAll}
            disabled={loading || saving}
          >
            ↻ Refresh
          </button>
        </div>

        {/* FILTERS */}

        <div style={styles.filterRow}>
          <input
            type="text"
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="Search by name or code..."
            style={styles.searchInput}
          />

          <select
            value={collegeFilter}
            onChange={(e) =>
              setCollegeFilter(e.target.value)
            }
            style={styles.filterSelect}
          >
            <option value="">
              All Colleges
            </option>

            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value)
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
              setCollegeFilter("");
              setStatusFilter("");
            }}
          >
            Clear Filters
          </button>
        </div>

        {/* TABLE / EMPTY STATE */}

        {filtered.length === 0 ? (
          <div style={styles.emptyState}>
            <strong>No departments found</strong>

            <span>
              Try adjusting the filters or add a new
              department.
            </span>
          </div>
        ) : (
          <>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>ID</th>
                  <th style={styles.th}>Code</th>
                  <th style={styles.th}>Name</th>
                  <th style={styles.th}>Program</th>
                  <th style={styles.th}>College</th>
                  <th style={styles.th}>Duration</th>
                  <th style={styles.th}>Department Head</th>
                  <th style={styles.th}>Status</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {departmentPagination.visibleItems.map((d) => (
                  <tr key={d.id}>
                    <td style={styles.td}>#{d.id}</td>

                    <td style={styles.td}>
                      <span style={styles.codeBadge}>
                        {d.code}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <strong>{d.name}</strong>
                      {String(d.code || "").toUpperCase() ===
                        "GENERAL" && (
                        <div
                          style={{
                            marginTop: "4px",
                            color: "#64748b",
                            fontSize: "11px",
                            fontWeight: 600,
                          }}
                        >
                          Temporary freshman placement
                        </div>
                      )}
                    </td>
                    <td style={styles.td}>{d.program || "—"}</td>
                    <td style={styles.td}>
                      {getCollegeName(d.collegeId)}
                    </td>

                    <td style={styles.td}>{Number(d.durationYears || 4)} years</td>

                    <td style={styles.td}>
                      {d.departmentHead
                        ? `${d.departmentHead.firstName || ""} ${d.departmentHead.lastName || ""}`.trim() || "Unnamed Department Head"
                        : "—"}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={
                          d.status === "ACTIVE"
                            ? styles.activeBadge
                            : styles.inactiveBadge
                        }
                      >
                        {d.status}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <div style={styles.actionGroup}>
                        {String(d.code || "").toUpperCase() ===
                        "GENERAL" ? (
                          <span
                            style={{
                              color: "#64748b",
                              fontSize: "12px",
                              fontWeight: 700,
                            }}
                          >
                            System protected
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              style={styles.editButton}
                              onClick={() => openEdit(d)}
                              disabled={saving}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              style={styles.deleteButton}
                              onClick={() => handleDelete(d)}
                              disabled={saving}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...departmentPagination} />
        </>
)}
      </div>
    </div>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = {
  page: {
    padding: "28px",
    maxWidth: "1400px",
    margin: "0 auto",
    boxSizing: "border-box",
  },

  breadcrumb: {
    fontSize: "12px",
    color: "#6b7280",
    marginBottom: "7px",
    fontWeight: "600",
  },

  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    color: "#111827",
    fontWeight: "700",
  },

  subtitle: {
    marginTop: "8px",
    marginBottom: 0,
    color: "#6b7280",
    fontSize: "15px",
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow: "0 2px 10px rgba(0,0,0,0.035)",
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "20px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "20px",
    color: "#111827",
    fontWeight: "700",
  },

  sectionSubtitle: {
    margin: "6px 0 0",
    color: "#6b7280",
    fontSize: "13px",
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
  },

  refreshButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    padding: "9px 13px",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
  },

  closeButton: {
    border: "none",
    background: "transparent",
    color: "#6b7280",
    fontSize: "25px",
    cursor: "pointer",
    lineHeight: 1,
  },

  form: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(220px, 1fr))",
    gap: "18px",
  },

  formGroup: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },

  label: {
    marginBottom: "7px",
    color: "#374151",
    fontSize: "13px",
    fontWeight: "600",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    fontSize: "14px",
  },

  helpText: {
    marginTop: "6px",
    color: "#6b7280",
    fontSize: "12px",
  },

  formActions: {
    gridColumn: "1 / -1",
    display: "flex",
    gap: "10px",
    marginTop: "3px",
  },

  errorBox: {
    position: "relative",
    display: "flex",
    gap: "10px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "12px 40px 12px 14px",
    borderRadius: "8px",
    marginBottom: "18px",
    fontSize: "14px",
  },

  successBox: {
    position: "relative",
    display: "flex",
    gap: "10px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#15803d",
    padding: "12px 40px 12px 14px",
    borderRadius: "8px",
    marginBottom: "18px",
    fontSize: "14px",
  },

  closeMsg: {
    position: "absolute",
    right: "12px",
    top: "8px",
    border: "none",
    background: "transparent",
    color: "inherit",
    fontSize: "21px",
    cursor: "pointer",
  },

  filterHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "18px",
    flexWrap: "wrap",
  },

  filterRow: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    flexWrap: "wrap",
  },

  searchInput: {
    flex: "1 1 300px",
    minWidth: "240px",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px",
    boxSizing: "border-box",
  },

  filterSelect: {
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    minWidth: "150px",
    fontSize: "14px",
  },

  tableWrapper: {
    overflowX: "auto",
    border: "1px solid #e5e7eb",
    borderRadius: "9px",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "900px",
  },

  th: {
    textAlign: "left",
    padding: "13px",
    background: "#f9fafb",
    borderBottom: "1px solid #e5e7eb",
    color: "#374151",
    fontSize: "12px",
    fontWeight: "700",
  },

  td: {
    padding: "13px",
    borderBottom: "1px solid #f3f4f6",
    color: "#374151",
    fontSize: "14px",
  },

  codeBadge: {
    display: "inline-block",
    padding: "4px 8px",
    borderRadius: "6px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "11px",
    fontWeight: "700",
  },

  activeBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "14px",
    background: "#ecfdf5",
    color: "#047857",
    fontSize: "11px",
    fontWeight: "700",
  },

  inactiveBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "14px",
    background: "#fef2f2",
    color: "#b91c1c",
    fontSize: "11px",
    fontWeight: "700",
  },

  actionGroup: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap",
  },

  editButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },

  deleteButton: {
    background: "#fef2f2",
    color: "#b91c1c",
    border: "1px solid #fecaca",
    borderRadius: "7px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },

  emptyState: {
    padding: "45px 20px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    color: "#6b7280",
    background: "#f9fafb",
    borderRadius: "8px",
  },

  loadingCard: {
    minHeight: "220px",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "35px",
    textAlign: "center",
    color: "#6b7280",
  },
};

export default Departments;
