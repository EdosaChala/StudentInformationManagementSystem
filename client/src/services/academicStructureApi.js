
const API_BASE = "http://localhost:5000/api";

/*
|--------------------------------------------------------------------------
| Authentication token
|--------------------------------------------------------------------------
*/

function getToken() {
  return localStorage.getItem("sims_token");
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
| Academic Structure
|--------------------------------------------------------------------------
*/

/*
 * GET:
 * /api/academic-structure
 */

export async function getAcademicStructure() {
  return request(
    "/academic-structure"
  );
}

/*
|--------------------------------------------------------------------------
| Colleges
|--------------------------------------------------------------------------
*/

/*
 * GET:
 * /api/academic-structure/colleges
 */

export async function getColleges() {
  return request(
    "/academic-structure/colleges"
  );
}

/*
 * POST:
 * /api/academic-structure/colleges
 */

export async function createCollege(
  payload
) {
  return request(
    "/academic-structure/colleges",
    {
      method: "POST",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * PUT:
 * /api/academic-structure/colleges/:id
 */

export async function updateCollege(
  id,
  payload
) {
  return request(
    `/academic-structure/colleges/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * DELETE:
 * /api/academic-structure/colleges/:id
 */

export async function deleteCollege(
  id
) {
  return request(
    `/academic-structure/colleges/${id}`,
    {
      method: "DELETE",
    }
  );
}

/*
|--------------------------------------------------------------------------
| Departments
|--------------------------------------------------------------------------
*/

/*
 * GET all departments
 */

export async function getDepartments(
  collegeId = null
) {
  let endpoint =
    "/academic-structure/departments";

  if (
    collegeId !== null &&
    collegeId !== undefined &&
    collegeId !== ""
  ) {
    endpoint += `?collegeId=${encodeURIComponent(
      collegeId
    )}`;
  }

  return request(endpoint);
}

/*
 * POST department
 */

export async function createDepartment(
  payload
) {
  return request(
    "/academic-structure/departments",
    {
      method: "POST",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * PUT department
 */

export async function updateDepartment(
  id,
  payload
) {
  return request(
    `/academic-structure/departments/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * DELETE department
 */

export async function deleteDepartment(
  id
) {
  return request(
    `/academic-structure/departments/${id}`,
    {
      method: "DELETE",
    }
  );
}

/*
|--------------------------------------------------------------------------
| Programs
|--------------------------------------------------------------------------
*/

/*
 * GET programs
 */

export async function getPrograms(
  departmentId = null
) {
  let endpoint =
    "/academic-structure/programs";

  if (
    departmentId !== null &&
    departmentId !== undefined &&
    departmentId !== ""
  ) {
    endpoint += `?departmentId=${encodeURIComponent(
      departmentId
    )}`;
  }

  return request(endpoint);
}

/*
 * POST program
 */

export async function createProgram(
  payload
) {
  return request(
    "/academic-structure/programs",
    {
      method: "POST",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * PUT program
 */

export async function updateProgram(
  id,
  payload
) {
  return request(
    `/academic-structure/programs/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * DELETE program
 */

export async function deleteProgram(
  id
) {
  return request(
    `/academic-structure/programs/${id}`,
    {
      method: "DELETE",
    }
  );
}

/*
|--------------------------------------------------------------------------
| Curricula
|--------------------------------------------------------------------------
*/

/*
 * GET curricula
 */

export async function getCurricula(
  programId = null
) {
  let endpoint =
    "/academic-structure/curricula";

  if (
    programId !== null &&
    programId !== undefined &&
    programId !== ""
  ) {
    endpoint += `?programId=${encodeURIComponent(
      programId
    )}`;
  }

  return request(endpoint);
}

/*
 * POST curriculum
 */

export async function createCurriculum(
  payload
) {
  return request(
    "/academic-structure/curricula",
    {
      method: "POST",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * PUT curriculum
 */

export async function updateCurriculum(
  id,
  payload
) {
  return request(
    `/academic-structure/curricula/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * DELETE curriculum
 */

export async function deleteCurriculum(
  id
) {
  return request(
    `/academic-structure/curricula/${id}`,
    {
      method: "DELETE",
    }
  );
}

/*
|--------------------------------------------------------------------------
| Curriculum Courses
|--------------------------------------------------------------------------
*/

/*
 * GET:
 * /api/academic-structure/curricula/:curriculumId/courses
 */

export async function getCurriculumCourses(
  curriculumId
) {
  if (!curriculumId) {
    throw new Error(
      "Curriculum ID is required."
    );
  }

  return request(
    `/academic-structure/curricula/${curriculumId}/courses`
  );
}

/*
 * POST:
 * Add course to curriculum
 */

export async function addCurriculumCourse(
  curriculumId,
  payload
) {
  if (!curriculumId) {
    throw new Error(
      "Curriculum ID is required."
    );
  }

  return request(
    `/academic-structure/curricula/${curriculumId}/courses`,
    {
      method: "POST",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * PUT:
 * Update curriculum course
 */

export async function updateCurriculumCourse(
  id,
  payload
) {
  if (!id) {
    throw new Error(
      "Curriculum course ID is required."
    );
  }

  return request(
    `/academic-structure/curriculum-courses/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(
        payload
      ),
    }
  );
}

/*
 * DELETE:
 * Remove course from curriculum
 */

export async function deleteCurriculumCourse(
  id
) {
  if (!id) {
    throw new Error(
      "Curriculum course ID is required."
    );
  }

  return request(
    `/academic-structure/curriculum-courses/${id}`,
    {
      method: "DELETE",
    }
  );
}

/*
|--------------------------------------------------------------------------
| Export object
|--------------------------------------------------------------------------
*/

const academicStructureApi = {
  getAcademicStructure,

  getColleges,
  createCollege,
  updateCollege,
  deleteCollege,

  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,

  getPrograms,
  createProgram,
  updateProgram,
  deleteProgram,

  getCurricula,
  createCurriculum,
  updateCurriculum,
  deleteCurriculum,

  getCurriculumCourses,
  addCurriculumCourse,
  updateCurriculumCourse,
  deleteCurriculumCourse,
};

export default academicStructureApi;
