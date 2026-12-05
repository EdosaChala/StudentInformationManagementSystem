const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

export function apiUrl(path = "") {
  const base = API_BASE_URL.replace(/\/+$/, "");
  const normalizedPath = String(path).startsWith("/")
    ? path
    : `/${path}`;

  return `${base}${normalizedPath}`;
}

export { API_BASE_URL };
