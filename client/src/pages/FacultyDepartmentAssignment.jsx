import { useEffect, useMemo, useState } from "react";
import { getDepartments, getFaculty, assignFacultyToDepartment } from "../services/api";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";
import "./FacultyDepartmentAssignment.css";

function unwrapDepartments(response) {
  if (Array.isArray(response)) return response;
  return response?.departments || response?.data?.departments || [];
}

function unwrapFaculty(response) {
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.faculty)) return response.faculty;
  if (Array.isArray(response?.data?.faculty)) return response.data.faculty;
  return [];
}

function FacultyDepartmentAssignment() {
  const [faculty, setFaculty] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [draftDepartments, setDraftDepartments] = useState({});

  useEffect(() => {
    let current = true;
    async function loadRecords() {
      setLoading(true);
      setError("");
      try {
        const [firstPage, departmentResponse] = await Promise.all([
          getFaculty({ page: 1, limit: 100 }),
          getDepartments(),
        ]);
        const pageCount = Math.max(1, Number(firstPage?.pagination?.totalPages) || 1);
        const laterPages = await Promise.all(
          Array.from({ length: pageCount - 1 }, (_, index) =>
            getFaculty({ page: index + 2, limit: 100 })
          )
        );
        if (!current) return;
        const allFaculty = [firstPage, ...laterPages].flatMap(unwrapFaculty);
        setFaculty(allFaculty);
        setDepartments(unwrapDepartments(departmentResponse));
        setDraftDepartments(Object.fromEntries(allFaculty.map((member) => [
          String(member.id), String(member.departmentId || ""),
        ])));
      } catch (requestError) {
        if (current) setError(requestError.message || "Could not load faculty and department records.");
      } finally {
        if (current) setLoading(false);
      }
    }
    loadRecords();
    return () => { current = false; };
  }, []);

  const departmentById = useMemo(
    () => new Map(departments.map((department) => [String(department.id), department])),
    [departments]
  );

  const filteredFaculty = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return faculty.filter((member) => {
      const name = [member.firstName, member.middleName, member.lastName].filter(Boolean).join(" ");
      const department = member.department || departmentById.get(String(member.departmentId));
      const matchesQuery = !query || [
        name, member.email, member.staffId, member.academicRank,
        department?.name, department?.code, department?.college?.name,
      ].some((value) => String(value || "").toLocaleLowerCase().includes(query));
      const matchesDepartment = !departmentFilter || String(member.departmentId || "") === departmentFilter;
      const matchesStatus = !statusFilter || (statusFilter === "ACTIVE" ? member.isActive : !member.isActive);
      return matchesQuery && matchesDepartment && matchesStatus;
    });
  }, [faculty, search, departmentFilter, statusFilter, departmentById]);

  const pagination = usePagination(filteredFaculty, `${search}|${departmentFilter}|${statusFilter}`);
  const assignedCount = faculty.filter((member) => member.departmentId).length;
  const unassignedCount = faculty.length - assignedCount;
  const activeDepartmentOptions = departments.filter((department) => department.status === "ACTIVE");

  async function saveDepartmentAssignment(member) {
    const facultyId = String(member.id);
    const departmentId = draftDepartments[facultyId];
    if (!departmentId || departmentId === String(member.departmentId || "")) return;
    setSavingId(facultyId);
    setError("");
    setSuccess("");
    try {
      const response = await assignFacultyToDepartment(member.id, Number(departmentId));
      const department = departmentById.get(departmentId);
      setFaculty((current) => current.map((entry) => Number(entry.id) === Number(member.id)
        ? { ...entry, departmentId: Number(departmentId), department }
        : entry));
      setSuccess(response?.message || `${member.firstName} ${member.lastName} is now assigned to ${department?.name || "the selected department"}.`);
    } catch (requestError) {
      setError(requestError.message || "Could not update this faculty member's department.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <main className="fda-page">
      <header className="fda-header">
        <div>
          <div className="fda-eyebrow"><span /> UNIVERSITY STAFF ADMINISTRATION</div>
          <h1>Lecturer Department Assignment</h1>
          <p>Assign each faculty member to their home department. Course and section teaching assignments remain with Department Heads.</p>
        </div>
        <div className="fda-header-note"><span className="fda-lock-icon" aria-hidden="true">⌑</span><span><strong>Admin & Registrar</strong><small>Organization-level access</small></span></div>
      </header>

      {error && <div className="fda-message fda-message-error" role="alert"><strong>Could not complete the request</strong><span>{error}</span><button type="button" onClick={() => setError("")}>×</button></div>}
      {success && <div className="fda-message fda-message-success" role="status"><strong>Department assignment updated</strong><span>{success}</span><button type="button" onClick={() => setSuccess("")}>×</button></div>}

      <section className="fda-summary" aria-label="Faculty assignment summary">
        <SummaryCard label="Faculty accounts" value={loading ? "—" : faculty.length} detail="Across the university" icon="♙" tone="blue" />
        <SummaryCard label="Department records" value={loading ? "—" : departments.length} detail="Available in SIMS" icon="▦" tone="violet" />
        <SummaryCard label="Assigned" value={loading ? "—" : assignedCount} detail="Faculty with a department" icon="✓" tone="green" />
        <SummaryCard label="Needs assignment" value={loading ? "—" : unassignedCount} detail="Faculty without a department" icon="＋" tone="amber" />
      </section>

      <section className="fda-workspace">
        <div className="fda-toolbar">
          <label className="fda-search"><SearchIcon /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, staff ID, email, or department" aria-label="Search faculty department assignments" />{search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search">×</button>}</label>
          <label className="fda-filter"><span>Current department</span><select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.code} · {department.name}</option>)}</select></label>
          <label className="fda-filter fda-status-filter"><span>Account status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
        </div>

        <div className="fda-table-card">
          <div className="fda-table-heading"><div><span className="fda-kicker">LECTURER DIRECTORY</span><h2>Department membership</h2><p>Choose a department and save to change a lecturer’s organizational assignment.</p></div><span className="fda-result-count"><strong>{filteredFaculty.length}</strong> lecturers</span></div>
          <div className="fda-table-scroll">
            <table className="fda-table">
              <thead><tr><th>Faculty member</th><th>Staff ID</th><th>Academic rank</th><th>Current department</th><th>Account</th><th>Assign to department</th><th /></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan="7"><TableState title="Loading faculty directory" detail="Retrieving faculty and department records from SIMS…" busy /></td></tr>
                  : filteredFaculty.length === 0 ? <tr><td colSpan="7"><TableState title={faculty.length ? "No faculty match these filters" : "No faculty records returned"} detail={faculty.length ? "Try a different search or clear one of the filters." : "Faculty accounts from the configured SIMS API will appear here."} /></td></tr>
                    : pagination.visibleItems.map((member) => {
                      const department = member.department || departmentById.get(String(member.departmentId));
                      const targetDepartmentId = draftDepartments[String(member.id)] ?? String(member.departmentId || "");
                      const isChanged = targetDepartmentId && targetDepartmentId !== String(member.departmentId || "");
                      const isSaving = savingId === String(member.id);
                      return <tr key={member.id}>
                        <td><div className="fda-person"><span className="fda-avatar">{[member.firstName, member.lastName].filter(Boolean).map((name) => name.charAt(0)).join("").toUpperCase()}</span><div><strong>{[member.firstName, member.middleName, member.lastName].filter(Boolean).join(" ") || "Name not recorded"}</strong><span>{member.email || "Email not recorded"}</span></div></div></td>
                        <td><span className="fda-staff-id">{member.staffId || "—"}</span></td>
                        <td>{member.academicRank || "Not specified"}</td>
                        <td>{department ? <div className="fda-current-dept"><strong>{department.name}</strong><span>{department.code || "Department"}</span></div> : <span className="fda-unassigned">Not assigned</span>}</td>
                        <td><span className={member.isActive ? "fda-account-status is-active" : "fda-account-status is-inactive"}><i />{member.isActive ? "Active" : "Inactive"}</span></td>
                        <td><select className="fda-department-select" value={targetDepartmentId} onChange={(event) => setDraftDepartments((current) => ({ ...current, [String(member.id)]: event.target.value }))} aria-label={`Assign ${member.firstName} ${member.lastName} to a department`}><option value="">Choose department…</option>{departments.map((item) => <option key={item.id} value={item.id} disabled={item.status !== "ACTIVE"}>{item.code} · {item.name}{item.status !== "ACTIVE" ? " (inactive)" : ""}</option>)}</select></td>
                        <td><button className="fda-save-button" type="button" disabled={!isChanged || isSaving || !activeDepartmentOptions.some((item) => String(item.id) === targetDepartmentId)} onClick={() => saveDepartmentAssignment(member)}>{isSaving ? "Saving…" : member.departmentId ? "Save change" : "Assign"}</button></td>
                      </tr>;
                    })}
              </tbody>
            </table>
          </div>
          {!loading && <Pagination {...pagination} />}
        </div>
      </section>

      <aside className="fda-role-note"><span aria-hidden="true">i</span><p><strong>Two distinct responsibilities:</strong> Admin/Registrar maintain a faculty member’s department affiliation here. Department Heads manage course teaching assignments through the academic workflow. Changing a department does not automatically alter existing course assignments; Department Heads continue to manage those separately.</p></aside>
    </main>
  );
}

function SummaryCard({ label, value, detail, icon, tone }) {
  return <article className={`fda-summary-card tone-${tone}`}><span className="fda-summary-icon" aria-hidden="true">{icon}</span><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></article>;
}

function TableState({ title, detail, busy = false }) {
  return <div className="fda-table-state">{busy && <span className="fda-spinner" />}<div><strong>{title}</strong><p>{detail}</p></div></div>;
}

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.5" /><path d="m16 16 4.2 4.2" /></svg>;
}

export default FacultyDepartmentAssignment;
