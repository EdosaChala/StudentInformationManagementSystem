const API_BASE_URL =
  "http://localhost:5000";

async function request(
  endpoint,
  options = {}
) {
  const token =
    localStorage.getItem(
      "sims_token"
    );

  const response =
    await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        ...options,

        headers: {
          "Content-Type":
            "application/json",

          ...(token
            ? {
                Authorization:
                  `Bearer ${token}`,
              }
            : {}),

          ...(options.headers || {}),
        },
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message ||
        "Request failed."
    );
  }

  return data;
}

export async function getAcademicTerms() {
  return request(
    "/api/academic-terms"
  );
}

export async function getCurrentAcademicTerm() {
  return request(
    "/api/academic-terms/current"
  );
}

export async function getAcademicTerm(
  id
) {
  return request(
    `/api/academic-terms/${id}`
  );
}

export async function createAcademicTerm(
  payload
) {
  return request(
    "/api/academic-terms",
    {
      method: "POST",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

export async function updateAcademicTerm(
  id,
  payload
) {
  return request(
    `/api/academic-terms/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

export async function setCurrentAcademicTerm(
  id
) {
  return request(
    `/api/academic-terms/${id}/current`,
    {
      method: "PATCH",
    }
  );
}

export async function deleteAcademicTerm(
  id
) {
  return request(
    `/api/academic-terms/${id}`,
    {
      method: "DELETE",
    }
  );
}