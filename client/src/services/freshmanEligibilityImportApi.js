const API_BASE_URL = "http://localhost:5000/api";

/*
|--------------------------------------------------------------------------
| Shared authenticated request
|--------------------------------------------------------------------------
*/

async function authenticatedRequest(
  endpoint,
  options = {}
) {
  const token =
    localStorage.getItem("sims_token");

  if (!token) {
    throw new Error(
      "Your session has expired. Please log in again."
    );
  }

  const headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`,
  };

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      headers,
    }
  );

  let data = {};

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    if (
      response.status === 401
    ) {
      localStorage.removeItem(
        "sims_token"
      );

      localStorage.removeItem(
        "sims_user"
      );

      window.dispatchEvent(
        new Event(
          "sims-auth-changed"
        )
      );
    }

    throw new Error(
      data?.message ||
        `Request failed with status ${response.status}.`
    );
  }

  return data;
}

/*
|--------------------------------------------------------------------------
| Preview CSV
|--------------------------------------------------------------------------
|
| IMPORTANT:
| This does NOT modify the database.
|
|--------------------------------------------------------------------------
*/

export async function previewFreshmanEligibilityCsv(
  file
) {
  if (!file) {
    throw new Error(
      "Please select a CSV file."
    );
  }

  const formData =
    new FormData();

  formData.append(
    "file",
    file
  );

  return authenticatedRequest(
    "/freshman-eligibility/preview",
    {
      method: "POST",
      body: formData,
    }
  );
}

/*
|--------------------------------------------------------------------------
| Import CSV
|--------------------------------------------------------------------------
|
| IMPORTANT:
| Backend validates the CSV again before inserting records.
|
|--------------------------------------------------------------------------
*/

export async function importFreshmanEligibilityCsv(
  file
) {
  if (!file) {
    throw new Error(
      "Please select a CSV file."
    );
  }

  const formData =
    new FormData();

  formData.append(
    "file",
    file
  );

  return authenticatedRequest(
    "/freshman-eligibility/import",
    {
      method: "POST",
      body: formData,
    }
  );
}

/*
|--------------------------------------------------------------------------
| Download CSV template
|--------------------------------------------------------------------------
|
| This creates a browser download containing the exact required
| column headers and one example row.
|
| The example row must NOT be interpreted as a real university record.
|--------------------------------------------------------------------------
*/

export function downloadFreshmanEligibilityTemplate() {
  const headers = [
    "NationalID",
    "FirstName",
    "MiddleName",
    "LastName",
    "DateOfBirth",
    "Gender",
    "AcademicYear",
    "Stream",
    "PreviousSchool",
    "Region",
    "City",
    "Woreda",
  ];

  const exampleRow = [
    "123456789012",
    "Example",
    "Student",
    "Name",
    "2000-01-15",
    "MALE",
    "2026/27",
    "NATURAL_SCIENCE",
    "Example Secondary School",
    "Amhara",
    "Dessie",
    "01",
  ];

  const csvContent = [
    headers.join(","),
    exampleRow.join(","),
  ].join("\n");

  const blob =
    new Blob(
      [csvContent],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

  const url =
    URL.createObjectURL(blob);

  const link =
    document.createElement("a");

  link.href = url;

  link.download =
    "freshman-eligibility-template.csv";

  document.body.appendChild(
    link
  );

  link.click();

  document.body.removeChild(
    link
  );

  URL.revokeObjectURL(url);
}

export default {
  previewFreshmanEligibilityCsv,
  importFreshmanEligibilityCsv,
  downloadFreshmanEligibilityTemplate,
};
