
const API_BASE =
  "http://localhost:5000/api";

/*
|--------------------------------------------------------------------------
| Get JWT token
|--------------------------------------------------------------------------
*/

function getToken() {
  return localStorage.getItem(
    "sims_token"
  );
}

/*
|--------------------------------------------------------------------------
| Generic request helper
|--------------------------------------------------------------------------
*/

async function request(
  endpoint,
  options = {}
) {
  const token = getToken();

  const response = await fetch(
    `${API_BASE}${endpoint}`,
    {
      ...options,

      headers: {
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
      },
    }
  );

  const contentType =
    response.headers.get(
      "content-type"
    ) || "";

  let data;

  if (
    contentType.includes(
      "application/json"
    )
  ) {
    data =
      await response.json();
  } else {
    data =
      await response.text();
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data?.message
        ? data.message
        : typeof data === "string" &&
          data
        ? data
        : `Request failed with status ${response.status}.`;

    throw new Error(message);
  }

  return data;
}

/*
|--------------------------------------------------------------------------
| Current student's placement
|--------------------------------------------------------------------------
*/

export async function
getMyAcademicPlacement() {
  return request(
    "/student-academic/me"
  );
}

/*
|--------------------------------------------------------------------------
| All student placements
|--------------------------------------------------------------------------
|
| Used by Registrar, Department Head
| and Admin.
|
*/

export async function
getAllStudentAcademicPlacements() {
  return request(
    "/student-academic"
  );
}

/*
|--------------------------------------------------------------------------
| Specific student placement
|--------------------------------------------------------------------------
*/

export async function
getStudentAcademicPlacement(
  studentId
) {
  if (!studentId) {
    throw new Error(
      "Student ID is required."
    );
  }

  return request(
    `/student-academic/student/${encodeURIComponent(
      studentId
    )}`
  );
}

/*
|--------------------------------------------------------------------------
| Available programs
|--------------------------------------------------------------------------
*/

export async function
getAvailablePrograms() {
  return request(
    "/student-academic/programs"
  );
}

/*
|--------------------------------------------------------------------------
| Freshman progression
|--------------------------------------------------------------------------
*/

export async function
getMyStudentAcademicProgression() {
  return request(
    "/student-academic/progression/me"
  );
}

export async function
updateMyStudentAcademicPreferences(
  departmentIds
) {
  if (!Array.isArray(departmentIds)) {
    throw new Error(
      "Department preferences must be an array."
    );
  }

  return request(
    "/student-academic/progression/me/preferences",
    {
      method: "PUT",
      body: JSON.stringify({
        departmentIds: departmentIds.map(
          (departmentId) => Number(departmentId)
        ),
      }),
    }
  );
}

export async function
getStudentAcademicProgressions() {
  return request(
    "/student-academic/progression"
  );
}

export async function
getStudentAcademicCapacities(
  academicYear
) {
  const query = academicYear
    ? `?academicYear=${encodeURIComponent(academicYear)}`
    : "";
  return request(
    `/student-academic/progression/capacities${query}`
  );
}

export async function
updateStudentAcademicCapacity(
  departmentId,
  academicYear,
  capacity
) {
  if (!departmentId) {
    throw new Error("Department ID is required.");
  }
  if (!academicYear) {
    throw new Error("Cohort academic year is required.");
  }
  if (!Number.isInteger(Number(capacity)) || Number(capacity) < 0) {
    throw new Error("Department capacity must be a whole number of zero or more.");
  }

  return request(
    `/student-academic/progression/capacities/${encodeURIComponent(
      departmentId
    )}`,
    {
      method: "PUT",
      body: JSON.stringify({
        academicYear: String(academicYear),
        capacity: Number(capacity),
      }),
    }
  );
}

export async function
allocateStudentAcademicDepartments(
  academicYear
) {
  if (!academicYear) {
    throw new Error("Cohort academic year is required.");
  }

  return request(
    "/student-academic/progression/allocate",
    {
      method: "POST",
      body: JSON.stringify({
        academicYear: String(academicYear),
      }),
    }
  );
}

export async function assignStudentAcademicDepartment(studentId, departmentId) {
  if (!studentId) throw new Error("Student ID is required.");
  if (!departmentId) throw new Error("Department ID is required.");
  return request(
    `/student-academic/progression/${encodeURIComponent(studentId)}/department`,
    {
      method: "PUT",
      body: JSON.stringify({ departmentId: Number(departmentId) }),
    }
  );
}

/*
|--------------------------------------------------------------------------
| Program curricula
|--------------------------------------------------------------------------
*/

export async function
getProgramCurricula(
  programId
) {
  if (!programId) {
    throw new Error(
      "Program ID is required."
    );
  }

  return request(
    `/student-academic/programs/${encodeURIComponent(
      programId
    )}/curricula`
  );
}

/*
|--------------------------------------------------------------------------
| Assign / update placement
|--------------------------------------------------------------------------
*/

export async function
assignStudentAcademicPlacement(
  studentId,
  payload
) {
  if (!studentId) {
    throw new Error(
      "Student ID is required."
    );
  }

  if (!payload) {
    throw new Error(
      "Academic placement data is required."
    );
  }

  return request(
    `/student-academic/student/${encodeURIComponent(
      studentId
    )}`,
    {
      method: "PUT",

      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
|--------------------------------------------------------------------------
| Remove placement
|--------------------------------------------------------------------------
*/

export async function
removeStudentAcademicPlacement(
  studentId
) {
  if (!studentId) {
    throw new Error(
      "Student ID is required."
    );
  }

  return request(
    `/student-academic/student/${encodeURIComponent(
      studentId
    )}`,
    {
      method: "DELETE",
    }
  );
}

/*
|--------------------------------------------------------------------------
| Default export
|--------------------------------------------------------------------------
*/

const studentAcademicApi = {
  getMyAcademicPlacement,
  getAllStudentAcademicPlacements,
  getStudentAcademicPlacement,
  getAvailablePrograms,
  getMyStudentAcademicProgression,
  updateMyStudentAcademicPreferences,
  getStudentAcademicProgressions,
  getStudentAcademicCapacities,
  updateStudentAcademicCapacity,
  allocateStudentAcademicDepartments,
  assignStudentAcademicDepartment,
  getProgramCurricula,
  assignStudentAcademicPlacement,
  removeStudentAcademicPlacement,
};

export default studentAcademicApi;
