import { useCallback, useEffect, useState } from "react";
import {
  createCollege,
  deleteCollege,
  getColleges,
  updateCollege,
} from "../services/academicStructureApi";
import { getDepartments } from "../services/api";
import {
  GMAIL_EMAIL_MESSAGE,
  isValidGmailEmail,
} from "../utils/emailValidation";

const EMPTY_FORM = {
  code: "",
  name: "",
  deanName: "",
  officeLocation: "",
  phone: "",
  email: "",
  description: "",
  status: "ACTIVE",
};

export default function Colleges() {
  const [colleges, setColleges] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadColleges = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [collegeResult, departmentResult] = await Promise.all([
        getColleges(),
        getDepartments(),
      ]);
      setColleges(Array.isArray(collegeResult?.colleges) ? collegeResult.colleges : []);
      setDepartments(Array.isArray(departmentResult?.departments) ? departmentResult.departments : []);
    } catch (err) {
      setError(err.message || "Could not load colleges.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadColleges();
  }, [loadColleges]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: name === "code" ? value.toUpperCase() : value,
    }));
  }

  function resetForm() {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
  }

  function startEdit(college) {
    setEditingId(college.id);
    setForm({
      code: college.code || "",
      name: college.name || "",
      deanName: college.deanName || "",
      officeLocation: college.officeLocation || "",
      phone: college.phone || "",
      email: college.email || "",
      description: college.description || "",
      status: college.status || "ACTIVE",
    });
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!form.code.trim() || !form.name.trim()) {
      setError("College code and name are required.");
      return;
    }
    if (form.email.trim() && !isValidGmailEmail(form.email)) {
      setError(GMAIL_EMAIL_MESSAGE);
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateCollege(editingId, form);
        setSuccess("College updated successfully.");
      } else {
        await createCollege(form);
        setSuccess("College created successfully.");
      }
      resetForm();
      await loadColleges();
    } catch (err) {
      setError(err.message || "Could not save this college.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(college) {
    if (!window.confirm(`Delete college “${college.name}”?`)) return;
    setError("");
    setSuccess("");
    try {
      await deleteCollege(college.id);
      if (Number(editingId) === Number(college.id)) resetForm();
      setSuccess("College deleted successfully.");
      await loadColleges();
    } catch (err) {
      setError(err.message || "Could not delete this college.");
    }
  }

  return (
    <main className="colleges-page" style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 20px 48px" }}>
      <header style={{ marginBottom: 24 }}>
        <p style={{ margin: "0 0 6px", color: "#475569", fontSize: 13, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase" }}>Administration</p>
        <h1 style={{ margin: 0, color: "#17233b", fontSize: "clamp(26px, 4vw, 34px)" }}>Colleges</h1>
        <p style={{ margin: "8px 0 0", color: "#64748b" }}>Create and maintain the colleges that organize your academic departments.</p>
      </header>

      {error && <div role="alert" style={noticeStyle("error")}>{error}</div>}
      {success && <div role="status" style={noticeStyle("success")}>{success}</div>}

      <section style={{ ...cardStyle, marginBottom: 24 }}>
        <h2 style={sectionTitle}>{editingId ? "Edit college" : "Create a college"}</h2>
        <form onSubmit={handleSubmit}>
          <div style={formGrid}>
            <label style={labelStyle}>College code *
              <input required name="code" value={form.code} onChange={updateField} placeholder="e.g. CENG" style={inputStyle} />
            </label>
            <label style={labelStyle}>College name *
              <input required name="name" value={form.name} onChange={updateField} placeholder="e.g. College of Engineering" style={inputStyle} />
            </label>
            <label style={labelStyle}>College Dean
              <input name="deanName" value={form.deanName} onChange={updateField} placeholder="Dean name" style={inputStyle} />
            </label>
            <label style={labelStyle}>Email
              <input type="email" name="email" pattern="[A-Za-z0-9._%+-]+@gmail\.com" value={form.email} onChange={updateField} placeholder="college@gmail.com" style={inputStyle} />
            </label>
            <label style={labelStyle}>Office location
              <input name="officeLocation" value={form.officeLocation} onChange={updateField} placeholder="Building or campus" style={inputStyle} />
            </label>
            <label style={labelStyle}>Phone
              <input name="phone" value={form.phone} onChange={updateField} placeholder="Phone number" style={inputStyle} />
            </label>
            <label style={labelStyle}>Status
              <select name="status" value={form.status} onChange={updateField} style={inputStyle}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>
            <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>Description
              <textarea name="description" value={form.description} onChange={updateField} rows={3} placeholder="Optional description" style={{ ...inputStyle, resize: "vertical" }} />
            </label>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button type="submit" disabled={saving} style={primaryButton}>{saving ? "Saving…" : editingId ? "Save changes" : "Create college"}</button>
            {editingId && <button type="button" onClick={resetForm} disabled={saving} style={secondaryButton}>Cancel</button>}
          </div>
        </form>
      </section>

      <section style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
          <h2 style={{ ...sectionTitle, margin: 0 }}>College directory</h2>
          <span style={{ color: "#64748b", fontSize: 14 }}>{colleges.length} total</span>
        </div>
        {loading ? <p style={mutedText}>Loading colleges…</p> : colleges.length === 0 ? <p style={mutedText}>No colleges yet. Use the form above to create the first one.</p> : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 14 }}>
            {colleges.map((college) => (
              <article key={college.id} style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 18, background: "#fff" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
                  <div>
                    <span style={{ color: "#3349a8", fontSize: 12, fontWeight: 800, letterSpacing: ".08em" }}>{college.code}</span>
                    <h3 style={{ margin: "5px 0 8px", color: "#17233b", fontSize: 18 }}>{college.name}</h3>
                  </div>
                  <span style={{ ...statusStyle, background: college.status === "ACTIVE" ? "#dcfce7" : "#f1f5f9", color: college.status === "ACTIVE" ? "#166534" : "#475569" }}>{college.status || "ACTIVE"}</span>
                </div>
                {college.deanName && <p style={detailStyle}><strong>Dean:</strong> {college.deanName}</p>}
                {college.email && <p style={detailStyle}><strong>Email:</strong> {college.email}</p>}
                {college.officeLocation && <p style={detailStyle}><strong>Office:</strong> {college.officeLocation}</p>}
                <div style={departmentListStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginBottom: 9 }}>
                    <strong style={{ color: "#334155", fontSize: 13 }}>Departments</strong>
                    <span style={{ color: "#64748b", fontSize: 12 }}>{departments.filter((department) => Number(department.collegeId) === Number(college.id)).length}</span>
                  </div>
                  {departments.filter((department) => Number(department.collegeId) === Number(college.id)).length === 0 ? (
                    <p style={{ ...mutedText, margin: 0, fontSize: 12 }}>No departments assigned.</p>
                  ) : (
                    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
                      {departments.filter((department) => Number(department.collegeId) === Number(college.id)).map((department) => (
                        <li key={department.id} style={{ borderTop: "1px solid #e2e8f0", paddingTop: 8 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                            <span style={{ color: "#17233b", fontWeight: 650, fontSize: 13 }}>{department.name}</span>
                            <span style={{ color: "#64748b", fontSize: 11, whiteSpace: "nowrap" }}>{department.code}</span>
                          </div>
                          <p style={{ ...detailStyle, margin: "4px 0 0", fontSize: 12 }}>
                            <strong>Department Head:</strong>{" "}
                            {department.departmentHead
                              ? `${department.departmentHead.firstName || ""} ${department.departmentHead.lastName || ""}`.trim() || department.departmentHead.email || "Assigned"
                              : "Not assigned"}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                  <button type="button" onClick={() => startEdit(college)} style={secondaryButton}>Edit</button>
                  <button type="button" onClick={() => handleDelete(college)} style={dangerButton}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

const cardStyle = { padding: 22, border: "1px solid #e2e8f0", borderRadius: 14, background: "#fff", boxShadow: "0 8px 24px rgba(15, 23, 42, .04)" };
const sectionTitle = { margin: "0 0 18px", color: "#17233b", fontSize: 19 };
const formGrid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 14 };
const labelStyle = { display: "grid", gap: 7, color: "#334155", fontSize: 13, fontWeight: 650 };
const inputStyle = { width: "100%", boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 8, padding: "10px 11px", color: "#17233b", font: "inherit", background: "#fff" };
const primaryButton = { border: 0, borderRadius: 8, padding: "10px 16px", background: "#3349a8", color: "#fff", fontWeight: 700, cursor: "pointer" };
const secondaryButton = { border: "1px solid #cbd5e1", borderRadius: 8, padding: "9px 14px", background: "#fff", color: "#334155", fontWeight: 650, cursor: "pointer" };
const dangerButton = { border: "1px solid #fecaca", borderRadius: 8, padding: "9px 14px", background: "#fff", color: "#b91c1c", fontWeight: 650, cursor: "pointer" };
const statusStyle = { display: "inline-block", borderRadius: 999, padding: "4px 8px", fontSize: 10, fontWeight: 800, whiteSpace: "nowrap" };
const detailStyle = { margin: "6px 0", color: "#64748b", fontSize: 13, overflowWrap: "anywhere" };
const departmentListStyle = { marginTop: 14, padding: 12, borderRadius: 9, background: "#f8fafc", border: "1px solid #e2e8f0" };
const mutedText = { color: "#64748b", fontSize: 14 };
function noticeStyle(type) {
  const error = type === "error";
  return { marginBottom: 14, padding: "12px 14px", borderRadius: 9, border: `1px solid ${error ? "#fecaca" : "#bbf7d0"}`, background: error ? "#fef2f2" : "#f0fdf4", color: error ? "#991b1b" : "#166534" };
}
