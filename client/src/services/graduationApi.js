const API_BASE =
  "http://localhost:5000/api/graduation";

/*
|--------------------------------------------------------------------------
| Get authentication token
|--------------------------------------------------------------------------
*/

function getToken() {
  return (
    localStorage.getItem("sims_token") ||
    localStorage.getItem("token") ||
    sessionStorage.getItem("sims_token") ||
    sessionStorage.getItem("token") ||
    ""
  );
}

/*
|--------------------------------------------------------------------------
| Generic API request
|--------------------------------------------------------------------------
*/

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
    `${API_BASE}${endpoint}`,
    {
      ...options,
      headers,
    }
  );

  const data =
    await response
      .json()
      .catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
        `Request failed with status ${response.status}`
    );
  }

  return data;
}

/*
|--------------------------------------------------------------------------
| STUDENT
|--------------------------------------------------------------------------
*/

/*
| Get current student's eligibility
*/

export async function getMyGraduationEligibility() {
  return request(
    "/me/eligibility"
  );
}

/*
| Get current student's application
*/

export async function getMyGraduationApplication() {
  return request(
    "/me/application"
  );
}

/*
| Submit graduation application
*/

export async function applyForGraduation(
  notes = ""
) {
  return request(
    "/apply",
    {
      method: "POST",

      body: JSON.stringify({
        notes,
      }),
    }
  );
}

/*
|--------------------------------------------------------------------------
| STAFF
|--------------------------------------------------------------------------
*/

/*
| Get eligibility for a specific student
*/

export async function getGraduationEligibility(
  studentId
) {
  return request(
    `/eligibility/${studentId}`
  );
}

/*
| Get all graduation applications
*/

export async function getGraduationApplications() {
  return request(
    "/applications"
  );
}

/*
| Update graduation application status
*/

export async function updateGraduationStatus(
  id,
  status,
  notes = ""
) {
  return request(
    `/applications/${id}/status`,
    {
      method: "PUT",

      body: JSON.stringify({
        status,
        notes,
      }),
    }
  );
}

/*
| Refresh graduation eligibility
*/

export async function refreshGraduationEligibility(
  id
) {
  return request(
    `/applications/${id}/refresh`,
    {
      method: "POST",
    }
  );
}