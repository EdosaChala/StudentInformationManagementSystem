import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api",
});

/* =========================================================
   Attach SIMS auth token to every request
========================================================= */

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("sims_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

/* =========================================================
   LECTURE
========================================================= */

export async function getFaculty(params = {}) {
  const response = await api.get("/faculty", { params });
  return response.data;
}

export async function getFacultyById(id) {
  const response = await api.get(`/faculty/${id}`);
  return response.data.data;
}

export async function getFacultyAssignments(id) {
  const response = await api.get(`/faculty/${id}/assignments`);
  return response.data;
}