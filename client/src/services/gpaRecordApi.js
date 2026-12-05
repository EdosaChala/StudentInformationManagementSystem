const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function request(endpoint, options = {}) {
  const token = localStorage.getItem("sims_token");
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.message || "GPA request failed.");
  return data;
}

export function getGpaRecords(params = {}) {
  const query = new URLSearchParams();
  if (params.studentId) query.set("studentId", params.studentId);
  if (params.academicTermId) query.set("academicTermId", params.academicTermId);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request(`/gpa-records${suffix}`);
}

export function getGpaDetail(studentId, academicTermId) {
  return request(`/gpa-records/${studentId}/${academicTermId}`);
}

export function getStudentGpaHistory(studentId) {
  return request(`/gpa-records/students/${studentId}/history`);
}

export function saveGpaRecord(payload) {
  return request("/gpa-records", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function downloadGpaRecords({ academicTermId, format = "csv" } = {}) {
  const token = localStorage.getItem("sims_token");
  const query = new URLSearchParams({ format });
  if (academicTermId) query.set("academicTermId", academicTermId);
  const response = await fetch(`${API_BASE_URL}/gpa-records/export?${query.toString()}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.message || "Failed to export GPA records.");
  }
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] || `gpa-records.${format === "pdf" ? "pdf" : "csv"}`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
