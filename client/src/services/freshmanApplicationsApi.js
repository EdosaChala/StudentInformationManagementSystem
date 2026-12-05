const API_BASE_URL = "http://localhost:5000/api";

/*
|--------------------------------------------------------------------------
| Shared authenticated request
|--------------------------------------------------------------------------
*/

async function request(endpoint, options = {}) {
  const token = localStorage.getItem("sims_token");

  const headers = {
    ...(options.headers || {}),
  };

  /*
   * JSON requests only.
   * Do not force Content-Type for blob/document requests.
   */
  if (
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      headers,
    }
  );

  const contentType =
    response.headers.get("content-type") || "";

  let data = null;

  if (
    contentType.includes("application/json")
  ) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    throw new Error(
      data?.message ||
        "Freshman application request failed."
    );
  }

  return data;
}

/*
|--------------------------------------------------------------------------
| GET ALL APPLICATIONS
|--------------------------------------------------------------------------
*/

export async function getFreshmanApplications() {
  return request(
    "/freshman/applications"
  );
}

/*
|--------------------------------------------------------------------------
| GET ONE APPLICATION
|--------------------------------------------------------------------------
*/

export async function getFreshmanApplication(
  applicationId
) {
  if (!applicationId) {
    throw new Error(
      "Application ID is required."
    );
  }

  return request(
    `/freshman/applications/${applicationId}`
  );
}

/*
|--------------------------------------------------------------------------
| APPROVE / REJECT APPLICATION
|--------------------------------------------------------------------------
*/

export async function updateFreshmanApplicationStatus(
  applicationId,
  status,
  rejectionReason = ""
) {
  if (!applicationId) {
    throw new Error(
      "Application ID is required."
    );
  }

  const normalizedStatus =
    String(status || "")
      .trim()
      .toUpperCase();

  if (
    !["APPROVED", "REJECTED", "PENDING"].includes(
      normalizedStatus
    )
  ) {
    throw new Error(
      "Invalid application status."
    );
  }

  const payload = {
    status: normalizedStatus,
  };

  if (
    normalizedStatus === "REJECTED"
  ) {
    payload.rejectionReason =
      String(rejectionReason || "").trim();
  }

  return request(
    `/freshman/applications/${applicationId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

/*
|--------------------------------------------------------------------------
| VERIFY DOCUMENT
|--------------------------------------------------------------------------
*/

export async function verifyFreshmanDocument(
  documentId,
  verified,
  verificationNote = ""
) {
  if (!documentId) {
    throw new Error(
      "Document ID is required."
    );
  }

  return request(
    `/freshman/documents/${documentId}/verify`,
    {
      method: "PATCH",
      body: JSON.stringify({
        verified: Boolean(verified),
        verificationNote:
          String(
            verificationNote || ""
          ).trim(),
      }),
    }
  );
}

/*
|--------------------------------------------------------------------------
| FETCH DOCUMENT AS AUTHENTICATED BLOB
|--------------------------------------------------------------------------
|
| We cannot simply use:
|
|   window.open("/api/freshman/documents/1/view")
|
| because the browser would not automatically attach
| the SIMS Bearer token.
|
| Instead, fetch the protected document with the token
| and return a temporary object URL.
|--------------------------------------------------------------------------
*/

export async function getFreshmanDocumentBlobUrl(
  documentId
) {
  if (!documentId) {
    throw new Error(
      "Document ID is required."
    );
  }

  const token =
    localStorage.getItem("sims_token");

  if (!token) {
    throw new Error(
      "Authentication token is missing."
    );
  }

  const response = await fetch(
    `${API_BASE_URL}/freshman/documents/${documentId}/view`,
    {
      method: "GET",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    let message =
      "Unable to open document.";

    try {
      const data =
        await response.json();

      message =
        data?.message || message;
    } catch {
      // Response was not JSON.
    }

    throw new Error(message);
  }

  const blob =
    await response.blob();

  return URL.createObjectURL(blob);
}