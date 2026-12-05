import { useCallback, useEffect, useMemo, useState } from "react";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";

import getFreshmanEligibilityRecords from "../services/freshmanEligibilityRecordsApi";

function fullName(student) {
  return [student?.firstName, student?.middleName, student?.lastName]
    .filter(Boolean)
    .join(" ") || "Unnamed student";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString();
}

function statusLabel(status) {
  return String(status || "UNKNOWN")
    .trim()
    .replaceAll("_", " ");
}

function FreshmanRegistration() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadStudents = useCallback(async (silent = false) => {
    try {
      silent ? setRefreshing(true) : setLoading(true);
      setError("");

      const result = await getFreshmanEligibilityRecords();
      setStudents(Array.isArray(result?.students) ? result.students : []);
    } catch (err) {
      console.error("Freshman registration students error:", err);
      setError(err?.message || "Unable to load imported freshman students.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filteredStudents = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return students.filter((student) => {
      const matchesStatus =
        statusFilter === "ALL" ||
        String(student.registrationStatus || "") === statusFilter;

      const searchableText = [
        fullName(student),
        student.nationalId,
        student.studentId,
        student.academicYear,
        student.stream,
        student.previousSchool,
        student.region,
        student.city,
        student.woreda,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchableText.includes(normalizedSearch);
    });
  }, [search, statusFilter, students]);

  const studentPagination = usePagination(
    filteredStudents,
    [search, statusFilter].join("|")
  );

  const eligibleCount = students.filter(
    (student) => student.registrationStatus === "ELIGIBLE"
  ).length;
  const registeredCount = students.filter(
    (student) => student.registrationStatus === "REGISTERED"
  ).length;
  const blockedCount = students.filter(
    (student) => student.registrationStatus === "BLOCKED"
  ).length;

  return (
    <main style={{ padding: "28px", maxWidth: "1500px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "18px", flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          <p style={{ margin: "0 0 6px", color: "#2563eb", fontWeight: 700, letterSpacing: "0.08em", fontSize: "12px" }}>
            FRESHMAN REGISTRATION
          </p>
          <h1 style={{ margin: 0, color: "#172554" }}>Imported Eligible Students</h1>
          <p style={{ color: "#64748b", margin: "8px 0 0" }}>
            Students uploaded by Admin or Registrar through Freshman Eligibility appear here automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadStudents(true)}
          disabled={loading || refreshing}
          style={{ border: "1px solid #bfdbfe", background: "#eff6ff", color: "#1d4ed8", borderRadius: "8px", padding: "10px 15px", fontWeight: 700, cursor: "pointer" }}
        >
          {refreshing ? "Refreshing..." : "Refresh Students"}
        </button>
      </div>

      {error && (
        <div style={{ marginTop: "20px", padding: "14px", background: "#fee2e2", color: "#991b1b", borderRadius: "8px" }}>
          {error}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "14px", margin: "26px 0" }}>
        {[
          ["Total imported", students.length, "#eff6ff", "#1d4ed8"],
          ["Eligible", eligibleCount, "#ecfdf5", "#047857"],
          ["Registered", registeredCount, "#f8fafc", "#475569"],
          ["Blocked", blockedCount, "#fff7ed", "#c2410c"],
        ].map(([label, value, background, color]) => (
          <div key={label} style={{ background, borderRadius: "10px", padding: "17px 18px", border: "1px solid #e2e8f0" }}>
            <div style={{ color: "#64748b", fontSize: "13px" }}>{label}</div>
            <strong style={{ display: "block", marginTop: "6px", color, fontSize: "25px" }}>{value}</strong>
          </div>
        ))}
      </div>

      <section style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "12px", overflow: "hidden" }}>
        <div style={{ display: "flex", gap: "12px", padding: "16px", flexWrap: "wrap", borderBottom: "1px solid #e2e8f0" }}>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, National ID, school, city..."
            style={{ flex: "1 1 320px", padding: "11px 12px", border: "1px solid #cbd5e1", borderRadius: "7px" }}
          />
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            style={{ padding: "11px 12px", border: "1px solid #cbd5e1", borderRadius: "7px", background: "white" }}
          >
            <option value="ALL">All statuses</option>
            <option value="ELIGIBLE">Eligible</option>
            <option value="REGISTERED">Registered</option>
            <option value="BLOCKED">Blocked</option>
          </select>
        </div>

        {loading ? (
          <div style={{ padding: "42px", textAlign: "center", color: "#64748b" }}>Loading imported students...</div>
        ) : filteredStudents.length === 0 ? (
          <div style={{ padding: "42px", textAlign: "center", color: "#64748b" }}>
            {students.length === 0 ? "No freshman eligibility records have been imported yet." : "No students match the current search or status filter."}
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1050px" }}>
              <thead>
                <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                  {["Student", "National ID", "Academic Year", "Stream", "Previous School", "Location", "Status", "Imported"].map((heading) => (
                    <th key={heading} style={{ padding: "13px 15px", color: "#475569", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.04em" }}>{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {studentPagination.visibleItems.map((student) => {
                  const status = String(student.registrationStatus || "UNKNOWN");
                  const statusColors = status === "ELIGIBLE"
                    ? ["#dcfce7", "#166534"]
                    : status === "REGISTERED"
                      ? ["#e2e8f0", "#475569"]
                      : ["#ffedd5", "#9a3412"];

                  return (
                    <tr key={student.id} style={{ borderTop: "1px solid #e2e8f0" }}>
                      <td style={{ padding: "14px 15px" }}>
                        <strong>{fullName(student)}</strong>
                        <div style={{ color: "#64748b", fontSize: "12px", marginTop: "3px" }}>{student.studentId || "ID pending"}</div>
                      </td>
                      <td style={{ padding: "14px 15px", fontFamily: "monospace" }}>{student.nationalId}</td>
                      <td style={{ padding: "14px 15px" }}>{student.academicYear}</td>
                      <td style={{ padding: "14px 15px" }}>{statusLabel(student.stream)}</td>
                      <td style={{ padding: "14px 15px" }}>{student.previousSchool}</td>
                      <td style={{ padding: "14px 15px" }}>{[student.city, student.region].filter(Boolean).join(", ") || "—"}</td>
                      <td style={{ padding: "14px 15px" }}><span style={{ display: "inline-block", padding: "5px 9px", borderRadius: "999px", background: statusColors[0], color: statusColors[1], fontSize: "12px", fontWeight: 700 }}>{statusLabel(status)}</span></td>
                      <td style={{ padding: "14px 15px", color: "#64748b" }}>{formatDate(student.importedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...studentPagination} />
      </section>
    </main>
  );
}

export default FreshmanRegistration;
