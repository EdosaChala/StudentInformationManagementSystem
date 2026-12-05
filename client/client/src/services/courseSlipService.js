const API_BASE =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

/* =========================================================
   TOKEN
========================================================= */

function getToken() {
  const keys = [
    "token",
    "accessToken",
    "authToken",
    "jwtToken",
    "sims_token",
  ];

  for (
    const key of keys
  ) {
    const localValue =
      localStorage.getItem(
        key
      );

    if (localValue) {
      return localValue;
    }

    const sessionValue =
      sessionStorage.getItem(
        key
      );

    if (sessionValue) {
      return sessionValue;
    }
  }

  return null;
}

/* =========================================================
   REQUEST
========================================================= */

async function request(
  path,
  options = {}
) {
  const token =
    getToken();

  const headers = {
    ...(options.body
      ? {
          "Content-Type":
            "application/json",
        }
      : {}),
    ...(token
      ? {
          Authorization:
            `Bearer ${token}`,
        }
      : {}),
    ...(options.headers || {}),
  };

  const response =
    await fetch(
      `${API_BASE}${path}`,
      {
        ...options,
        headers,
      }
    );

  const contentType =
    response.headers.get(
      "content-type"
    ) || "";

  const data =
    contentType.includes(
      "application/json"
    )
      ? await response.json()
      : null;

  if (!response.ok) {
    throw new Error(
      data?.message ||
        `Request failed with status ${response.status}.`
    );
  }

  return data;
}

/* =========================================================
   ACADEMIC TERMS
========================================================= */

export async function getAcademicTerms() {
  return request(
    "/academic-terms"
  );
}

/* =========================================================
   BATCHES
========================================================= */

export async function getCourseSlipBatches() {
  return request(
    "/course-slips/batches"
  );
}

export async function getCourseSlipBatch(
  batchId
) {
  return request(
    `/course-slips/batches/${batchId}`
  );
}

/* =========================================================
   GENERATE
========================================================= */

export async function generateCourseSlipBatch(
  payload
) {
  return request(
    "/course-slips/batches/generate",
    {
      method:
        "POST",

      body:
        JSON.stringify(
          payload
        ),
    }
  );
}

/* =========================================================
   SEND
========================================================= */

export async function sendCourseSlipBatch(
  batchId
) {
  return request(
    `/course-slips/batches/${batchId}/send`,
    {
      method:
        "POST",
    }
  );
}

/* =========================================================
   STUDENT
========================================================= */

export async function getMyCourseSlips() {
  return request(
    "/course-slips/my"
  );
}

export async function getMyCourseSlip(
  slipId
) {
  return request(
    `/course-slips/my/${slipId}`
  );
}

/* =========================================================
   PDF
========================================================= */

export async function downloadCourseSlipPdf(
  slipId
) {
  const token =
    getToken();

  const response =
    await fetch(
      `${API_BASE}/course-slips/my/${slipId}/pdf`,
      {
        headers: {
          ...(token
            ? {
                Authorization:
                  `Bearer ${token}`,
              }
            : {}),
        },
      }
    );

  if (!response.ok) {
    let message =
      `PDF request failed (${response.status}).`;

    try {
      const data =
        await response.json();

      message =
        data.message ||
        message;
    } catch {
      // PDF error body may not be JSON.
    }

    throw new Error(
      message
    );
  }

  return response.blob();
}