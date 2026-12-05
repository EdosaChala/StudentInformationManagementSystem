const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

function getToken() {
  const possibleKeys = [
    "sims_token",
    "token",
    "accessToken",
    "authToken",
    "jwtToken",
  ];

  for (const key of possibleKeys) {
    const value =
      localStorage.getItem(key) ||
      sessionStorage.getItem(key);

    if (value) {
      return value;
    }
  }

  return null;
}

async function request(
  endpoint,
  options = {}
) {
  const token = getToken();

  const headers = {
    "Content-Type": "application/json",

    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization =
      `Bearer ${token}`;
  }

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      headers,
    }
  );

  let payload = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(
      payload?.message ||
        `Request failed with status ${response.status}.`
    );
  }

  return payload;
}

/**
 * Get departments visible to the current user.
 *
 * ADMIN / REGISTRAR / COLLEAGUE:
 * all departments
 *
 * LECTURE / DEPARTMENT_HEAD / STUDENT:
 * only their own department
 */
export async function getDepartmentOptions() {
  return request(
    "/department-profile/departments"
  );
}

/**
 * Automatically resolve the logged-in user's department.
 */
export async function getMyDepartmentProfile() {
  return request(
    "/department-profile/me"
  );
}

/**
 * Load a specific department.
 */
export async function getDepartmentProfile(
  departmentId
) {
  return request(
    `/department-profile/${departmentId}`
  );
}

/**
 * ADMIN / REGISTRAR only.
 *
 * This API manages values displayed as
 * read-only settings on the department page.
 */
export async function updateDepartmentSettings(
  departmentId,
  data
) {
  return request(
    `/department-profile/${departmentId}/settings`,
    {
      method: "PATCH",
      body: JSON.stringify(data),
    }
  );
}

export default {
  getDepartmentOptions,
  getMyDepartmentProfile,
  getDepartmentProfile,
  updateDepartmentSettings,
};