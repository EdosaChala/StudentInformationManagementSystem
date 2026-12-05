/* =========================================================
   SIMS COURSE SLIP SERVICE
========================================================= */

const API_BASE =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

/* =========================================================
   TOKEN
========================================================= */

function getToken() {
  const possibleKeys = [
    "sims_token",
    "token",
    "accessToken",
    "authToken",
    "jwtToken",
  ];

  for (
    const key of possibleKeys
  ) {
    const localToken =
      localStorage.getItem(key);

    if (localToken) {
      return localToken;
    }

    const sessionToken =
      sessionStorage.getItem(key);

    if (sessionToken) {
      return sessionToken;
    }
  }

  return null;
}

/* =========================================================
   AUTH HEADERS
========================================================= */

function getHeaders(
  includeJson = false
) {
  const token =
    getToken();

  const headers = {};

  if (includeJson) {
    headers[
      "Content-Type"
    ] = "application/json";
  }

  if (token) {
    headers.Authorization =
      `Bearer ${token}`;
  }

  return headers;
}

/* =========================================================
   GENERAL API REQUEST
========================================================= */

async function apiRequest(
  endpoint,
  options = {}
) {
  const response =
    await fetch(
      `${API_BASE}${endpoint}`,
      {
        ...options,

        headers: {
          ...getHeaders(
            Boolean(
              options.body
            )
          ),

          ...(options.headers ||
            {}),
        },
      }
    );

  const contentType =
    response.headers.get(
      "content-type"
    ) || "";

  let data = null;

  if (
    contentType.includes(
      "application/json"
    )
  ) {
    data =
      await response.json();
  } else {
    const text =
      await response.text();

    if (text) {
      data = {
        message: text,
      };
    }
  }

  if (!response.ok) {
    const rawMessage = data?.message;
    const message =
      typeof rawMessage === "string"
        ? rawMessage
        : rawMessage && typeof rawMessage === "object"
        ? rawMessage.message ||
          rawMessage.error ||
          JSON.stringify(rawMessage)
        : `Request failed with status ${response.status}.`;

    const error =
      new Error(message);

    error.status =
      response.status;

    error.data = data;

    throw error;
  }

  return data;
}

/* =========================================================
   GET ACADEMIC TERMS
========================================================= */

export async function getAcademicTerms() {
  return apiRequest(
    "/academic-terms",
    {
      method: "GET",
    }
  );
}

/* =========================================================
   GET COURSE SLIP BATCHES
========================================================= */

export async function getCourseSlipBatches() {
  return apiRequest(
    "/course-slips/batches",
    {
      method: "GET",
    }
  );
}

/* =========================================================
   GET ONE COURSE SLIP BATCH
========================================================= */

export async function getCourseSlipBatch(
  batchId
) {
  if (!batchId) {
    throw new Error(
      "Course slip batch ID is required."
    );
  }

  return apiRequest(
    `/course-slips/batches/${encodeURIComponent(
      batchId
    )}`,
    {
      method: "GET",
    }
  );
}

/* =========================================================
   GENERATE COURSE SLIP BATCH
========================================================= */

export async function generateCourseSlipBatch(
  payload
) {
  if (!payload) {
    throw new Error(
      "Course slip generation data is required."
    );
  }

  if (
    !payload.academicTermId
  ) {
    throw new Error(
      "Academic term is required."
    );
  }

  if (!payload.yearLevel) {
    throw new Error(
      "Year of study is required."
    );
  }

  if (
    !Number.isInteger(Number(payload.generalCreditHours)) ||
    Number(payload.generalCreditHours) <= 0
  ) {
    throw new Error(
      "General credit hours must be a positive whole number."
    );
  }

  return apiRequest(
    "/course-slips/batches/generate",
    {
      method: "POST",

      body: JSON.stringify(
        {
          academicTermId:
            Number(
              payload.academicTermId
            ),

          yearLevel:
            Number(
              payload.yearLevel
            ),

          generalCreditHours:
            Number(
              payload.generalCreditHours
            ),

          ...(Array.isArray(payload.selectedCourseIds)
            ? {
                selectedCourseIds: payload.selectedCourseIds.map(Number),
              }
            : {}),

          ...(payload.departmentId
            ? {
                departmentId:
                  Number(
                    payload.departmentId
                  ),
              }
            : {}),

          ...(payload.notes
            ? {
                notes:
                  String(
                    payload.notes
                  ).trim(),
              }
            : {}),
        }
      ),
    }
  );
}

/* =========================================================
   SEND COURSE SLIP BATCH
========================================================= */

export async function sendCourseSlipBatch(
  batchId
) {
  if (!batchId) {
    throw new Error(
      "Course slip batch ID is required."
    );
  }

  return apiRequest(
    `/course-slips/batches/${encodeURIComponent(
      batchId
    )}/send`,
    {
      method: "POST",
    }
  );
}

/* =========================================================
   STUDENT — GET MY COURSE SLIPS
========================================================= */

export async function getMyCourseSlips() {
  return apiRequest(
    "/course-slips/my",
    {
      method: "GET",
    }
  );
}

/* =========================================================
   STUDENT — GET ONE COURSE SLIP
========================================================= */

export async function getMyCourseSlip(
  slipId
) {
  if (!slipId) {
    throw new Error(
      "Course slip ID is required."
    );
  }

  return apiRequest(
    `/course-slips/my/${encodeURIComponent(
      slipId
    )}`,
    {
      method: "GET",
    }
  );
}

/* =========================================================
   STUDENT — DOWNLOAD COURSE SLIP PDF
========================================================= */

export async function downloadCourseSlipPdf(
  slipId
) {
  if (!slipId) {
    throw new Error(
      "Course slip ID is required."
    );
  }

  const response =
    await fetch(
      `${API_BASE}/course-slips/${encodeURIComponent(
        slipId
      )}/pdf`,
      {
        method: "GET",

        headers:
          getHeaders(false),
      }
    );

  const contentType =
    response.headers.get(
      "content-type"
    ) || "";

  if (!response.ok) {
    let message =
      `Failed to download course slip PDF (${response.status}).`;

    if (
      contentType.includes(
        "application/json"
      )
    ) {
      try {
        const data =
          await response.json();

        message =
          data?.message ||
          message;
      } catch {
        // Keep default error.
      }
    } else {
      try {
        const text =
          await response.text();

        if (text) {
          message = text;
        }
      } catch {
        // Keep default error.
      }
    }

    const error =
      new Error(message);

    error.status =
      response.status;

    throw error;
  }

  const blob =
    await response.blob();

  if (
    !blob ||
    blob.size === 0
  ) {
    throw new Error(
      "The server returned an empty PDF."
    );
  }

  /*
    Make sure the browser receives a PDF.
  */

  if (
    !blob.type ||
    blob.type ===
      "application/octet-stream"
  ) {
    return new Blob(
      [blob],
      {
        type:
          "application/pdf",
      }
    );
  }

  return blob;
}

/* =========================================================
   OPEN PDF IN NEW TAB
========================================================= */

export async function openCourseSlipPdf(
  slipId
) {
  const blob =
    await downloadCourseSlipPdf(
      slipId
    );

  const url =
    window.URL.createObjectURL(
      blob
    );

  window.open(
    url,
    "_blank",
    "noopener,noreferrer"
  );

  /*
    Give the browser enough time to load
    the object URL before releasing it.
  */

  window.setTimeout(
    () => {
      window.URL.revokeObjectURL(
        url
      );
    },
    60_000
  );

  return url;
}

/* =========================================================
   REFRESH STUDENT SLIP
========================================================= */

export async function refreshMyCourseSlips() {
  return getMyCourseSlips();
}

/* =========================================================
   DEFAULT SERVICE OBJECT
========================================================= */

const courseSlipService = {
  getAcademicTerms,

  getCourseSlipBatches,

  getCourseSlipBatch,

  generateCourseSlipBatch,

  sendCourseSlipBatch,

  getMyCourseSlips,

  getMyCourseSlip,

  downloadCourseSlipPdf,

  openCourseSlipPdf,

  refreshMyCourseSlips,
};

export default courseSlipService;
