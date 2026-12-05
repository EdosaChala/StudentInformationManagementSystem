
import { apiUrl } from "./apiConfig";

const API_BASE_URL = apiUrl("/api");

/* =========================================================
   GENERAL API REQUEST
========================================================= */

async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem("sims_token");

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      headers
    }
  );

  const contentType =
    response.headers.get("content-type");

  let data = null;

  if (
    contentType &&
    contentType.includes("application/json")
  ) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    throw new Error(
      data?.message ||
        "Request failed."
    );
  }

  return data;
}

/* =========================================================
   AUTHENTICATION
========================================================= */

export async function login(
  email,
  password
) {
  return apiRequest(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({
        email,
        password
      })
    }
  );
}

export async function getMyProfile() {
  return apiRequest("/users/me");
}

export async function changeMyPassword(
  currentPassword,
  newPassword,
  confirmPassword
) {
  return apiRequest("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      currentPassword,
      newPassword,
      confirmPassword,
    }),
  });
}

export async function uploadMyProfilePicture(file) {
  const token = localStorage.getItem("sims_token");
  const formData = new FormData();
  formData.append("avatar", file);
  const response = await fetch(`${API_BASE_URL}/users/me/avatar`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || "Failed to upload profile picture.");
  }
  window.dispatchEvent(new Event("profile-picture-updated"));
  return data;
}

export function logout() {
  localStorage.removeItem("sims_token");
  localStorage.removeItem("sims_user");
}

/* =========================================================
   DASHBOARD
========================================================= */

export async function getDashboard(params = {}) {
  const query = new URLSearchParams();

  if (params.period) {
    query.set("period", params.period);
  }

  const queryString = query.toString();
  return apiRequest(`/dashboard${queryString ? `?${queryString}` : ""}`);
}

/* =========================================================
   STUDENTS
========================================================= */

export async function getStudents() {
  return apiRequest("/students", {
    cache: "no-store",
  });
}

export async function getStudent(studentId) {
  return apiRequest(
    `/students/${studentId}`
  );
}

export async function createStudent(
  studentData
) {
  return apiRequest(
    "/students",
    {
      method: "POST",
      body: JSON.stringify(
        studentData
      )
    }
  );
}

export async function updateStudent(
  studentId,
  studentData
) {
  return apiRequest(
    `/students/${studentId}`,
    {
      method: "PUT",
      body: JSON.stringify(
        studentData
      )
    }
  );
}

export async function deleteStudent(
  studentId
) {
  return apiRequest(
    `/students/${studentId}`,
    {
      method: "DELETE"
    }
  );
}

/* =========================================================
   COURSES
========================================================= */

export async function getCourses(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set("page", params.page);
  if (params.limit) query.set("limit", params.limit);
  if (params.search) query.set("search", params.search);
  const queryString = query.toString();
  return apiRequest(`/courses${queryString ? `?${queryString}` : ""}`);
}

export async function getCourse(
  courseId
) {
  return apiRequest(
    `/courses/${courseId}`
  );
}

export async function createCourse(
  courseData
) {
  return apiRequest(
    "/courses",
    {
      method: "POST",
      body: JSON.stringify(
        courseData
      )
    }
  );
}

export async function updateCourse(
  courseId,
  courseData
) {
  return apiRequest(
    `/courses/${courseId}`,
    {
      method: "PUT",
      body: JSON.stringify(
        courseData
      )
    }
  );
}

export async function deleteCourse(
  courseId
) {
  return apiRequest(
    `/courses/${courseId}`,
    {
      method: "DELETE"
    }
  );
}

/* =========================================================
   REPORTS
========================================================= */

export async function getReports() {
  return apiRequest("/reports");
}

/* =========================================================
   USERS
========================================================= */

export async function getUsers() {
  return apiRequest(
    "/users"
  );
}

export async function getUser(
  userId
) {
  return apiRequest(
    `/users/${userId}`
  );
}

export async function createUser(
  userData
) {
  return apiRequest(
    "/users",
    {
      method: "POST",
      body: JSON.stringify(
        userData
      )
    }
  );
}

export async function updateUser(
  userId,
  userData
) {
  return apiRequest(
    `/users/${userId}`,
    {
      method: "PUT",
      body: JSON.stringify(
        userData
      )
    }
  );
}
/* =========================================================
   DEPARTMENTS
========================================================= */

/* =========================================================
   DEPARTMENTS
========================================================= */

/* =========================================================
   DEPARTMENTS
========================================================= */

export async function getDepartments(collegeId) {
  try {
    const currentUser = JSON.parse(localStorage.getItem("sims_user") || "null");
    if (String(currentUser?.role || "").trim().toUpperCase() === "COLLEAGUE_DEAN") {
      return apiRequest("/college/department-head-management/directory");
    }
  } catch {
    // The authenticated server remains the authority if local profile data is unavailable.
  }

  const url = collegeId
    ? `/departments?collegeId=${collegeId}`
    : "/departments";

  return apiRequest(url);
}

export async function getDepartment(id) {
  return apiRequest(`/departments/${id}`);
}

export async function createDepartment(data) {
  return apiRequest("/departments", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateDepartment(id, data) {
  return apiRequest(`/departments/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteDepartment(id) {
  return apiRequest(`/departments/${id}`, {
    method: "DELETE",
  });
}

/* =========================================================
   COLLEGES (used by Departments page)
========================================================= */

export async function getColleges() {
  return apiRequest("/academic-structure/colleges");
}
/* =========================================================
   ENROLLMENTS / REGISTRATION
========================================================= */

export async function getEnrollments() {
  return apiRequest(
    "/enrollments"
  );
}

export async function getMyEnrollments() {
  return apiRequest(
    "/enrollments/me"
  );
}

export async function getEnrollment(
  enrollmentId
) {
  return apiRequest(
    `/enrollments/${enrollmentId}`
  );
}

export async function createEnrollment(
  enrollmentData
) {
  return apiRequest(
    "/enrollments",
    {
      method: "POST",
      body: JSON.stringify(
        enrollmentData
      )
    }
  );
}

export async function updateEnrollment(
  enrollmentId,
  enrollmentData
) {
  return apiRequest(
    `/enrollments/${enrollmentId}`,
    {
      method: "PUT",
      body: JSON.stringify(
        enrollmentData
      )
    }
  );
}

export async function deleteEnrollment(
  enrollmentId
) {
  return apiRequest(
    `/enrollments/${enrollmentId}`,
    {
      method: "DELETE"
    }
  );
}

/* =========================================================
   GRADES
========================================================= */

export async function getGrades() {
  return apiRequest(
    "/grades"
  );
}

export async function getGrade(
  gradeId
) {
  return apiRequest(
    `/grades/${gradeId}`
  );
}

export async function createGrade(
  gradeData
) {
  return apiRequest(
    "/grades",
    {
      method: "POST",
      body: JSON.stringify(
        gradeData
      )
    }
  );
}

export async function updateGrade(
  gradeId,
  gradeData
) {
  return apiRequest(
    `/grades/${gradeId}`,
    {
      method: "PUT",
      body: JSON.stringify(
        gradeData
      )
    }
  );
}

/* =========================================================
   TRANSCRIPTS
========================================================= */

export async function getCourseAssessmentMethod(courseId) {
  return apiRequest(`/grades/courses/${courseId}/assessment-method`);
}

export async function saveCourseAssessmentMethod(courseId, assessmentMethod) {
  return apiRequest(`/grades/courses/${courseId}/assessment-method`, {
    method: "PUT",
    body: JSON.stringify(assessmentMethod),
  });
}

export async function submitCourseGrades(courseId) {
  return apiRequest("/grades/submit-course", {
    method: "POST",
    body: JSON.stringify({ courseId: Number(courseId) }),
  });
}

export async function getSubmittedCourseGrades() {
  return apiRequest("/grade-governance/submissions");
}

export async function reviewCourseSubmission(courseId, decision, comment = "") {
  return apiRequest(`/grade-governance/submissions/${courseId}/review`, {
    method: "PATCH",
    body: JSON.stringify({ decision, comment }),
  });
}

export async function getMessageInbox() {
  return apiRequest("/messages/inbox");
}

export async function sendDirectMessage(message) {
  return apiRequest("/messages", {
    method: "POST",
    body: JSON.stringify(message),
  });
}

export async function markDirectMessageRead(messageId) {
  return apiRequest(`/messages/${messageId}/read`, { method: "PATCH" });
}

export async function markSystemNotificationRead(notificationId) {
  return apiRequest(`/messages/notifications/${notificationId}/read`, { method: "PATCH" });
}

export async function markDirectMessageInboxRead() {
  return apiRequest("/messages/read-all", { method: "PATCH" });
}

export async function getMyTranscript() {
  return apiRequest(
    "/transcripts/me"
  );
}

export async function getStudentTranscript(
  studentId
) {
  return apiRequest(
    `/transcripts/student/${studentId}`
  );
}

/* =========================================================
   TRANSCRIPT PDF - CURRENT STUDENT
========================================================= */

export async function downloadMyTranscriptPdf() {
  const token =
    localStorage.getItem(
      "sims_token"
    );

  if (!token) {
    throw new Error(
      "You are not authenticated. Please log in again."
    );
  }

  const response =
    await fetch(
      `${API_BASE_URL}/transcripts/me/pdf`,
      {
        method: "GET",
        headers: {
          Authorization:
            `Bearer ${token}`
        }
      }
    );

  if (!response.ok) {
    let message =
      "Failed to generate transcript PDF.";

    try {
      const contentType =
        response.headers.get(
          "content-type"
        );

      if (
        contentType &&
        contentType.includes(
          "application/json"
        )
      ) {
        const data =
          await response.json();

        message =
          data.message ||
          message;
      }
    } catch {
      // Keep default message.
    }

    throw new Error(message);
  }

  const blob =
    await response.blob();

  const url =
    window.URL.createObjectURL(
      blob
    );

  const link =
    document.createElement(
      "a"
    );

  link.href = url;
  link.download =
    "My-Transcript.pdf";

  document.body.appendChild(
    link
  );

  link.click();

  document.body.removeChild(
    link
  );

  window.URL.revokeObjectURL(
    url
  );
}

/* =========================================================
   TRANSCRIPT PDF - SELECTED STUDENT
========================================================= */

export async function downloadStudentTranscriptPdf(
  studentId,
  studentName = "Student"
) {
  const token =
    localStorage.getItem(
      "sims_token"
    );

  if (!token) {
    throw new Error(
      "You are not authenticated. Please log in again."
    );
  }

  const response =
    await fetch(
      `${API_BASE_URL}/transcripts/student/${studentId}/pdf`,
      {
        method: "GET",
        headers: {
          Authorization:
            `Bearer ${token}`
        }
      }
    );

  if (!response.ok) {
    let message =
      "Failed to generate transcript PDF.";

    try {
      const contentType =
        response.headers.get(
          "content-type"
        );

      if (
        contentType &&
        contentType.includes(
          "application/json"
        )
      ) {
        const data =
          await response.json();

        message =
          data.message ||
          message;
      }
    } catch {
      // Keep default message.
    }

    throw new Error(message);
  }

  const blob =
    await response.blob();

  const url =
    window.URL.createObjectURL(
      blob
    );

  const safeName =
    String(studentName)
      .trim()
      .replace(
        /[^a-z0-9]/gi,
        "_"
      )
      .replace(
        /_+/g,
        "_"
      );

  const link =
    document.createElement(
      "a"
    );

  link.href = url;

  link.download =
    `Transcript-${safeName || "Student"}.pdf`;

  document.body.appendChild(
    link
  );

  link.click();

  document.body.removeChild(
    link
  );

  window.URL.revokeObjectURL(
    url
  );
}
/* =========================================================
   LECTURE
========================================================= */

export async function getFaculty(params = {}) {
  const query = new URLSearchParams();

  if (params.page) query.append("page", params.page);
  if (params.limit) query.append("limit", params.limit);
  if (params.search) query.append("search", params.search);
  if (params.rank) query.append("rank", params.rank);
  if (params.status) query.append("status", params.status);
  if (params.departmentId)
    query.append("departmentId", params.departmentId);

  const qs = query.toString();

  return apiRequest(`/faculty${qs ? `?${qs}` : ""}`);
}

export async function getFacultyById(id) {
  return apiRequest(`/faculty/${id}`);
}

export async function getFacultyAssignmentsFor(id) {
  return apiRequest(`/faculty/${id}/assignments`);
}

/* =========================================================
   LECTURE ASSIGNMENTS
========================================================= */

export async function getMyFacultyAssignments() {
  return apiRequest("/faculty-assignments/mine");
}

export async function assignFacultyToDepartment(facultyId, departmentId) {
  return apiRequest(`/faculty-assignments/faculty/${facultyId}/department`, {
    method: "PATCH",
    body: JSON.stringify({ departmentId }),
  });
}

/* =========================================================
   API BASE URL
========================================================= */

export {
  API_BASE_URL
};


export async function getAuditLogs({
  page = 1,
  limit = 15,
  action = "",
  entityType = "",
  search = "",
} = {}) {
  const params = new URLSearchParams();

  params.append("page", page);
  params.append("limit", limit);

  if (action) params.append("action", action);
  if (entityType) params.append("entityType", entityType);
  if (search) params.append("search", search);

  const token = localStorage.getItem("sims_token");

  const response = await fetch(
    apiUrl(`/api/audit-logs?${params.toString()}`),
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {}),
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || "Failed to load audit logs."
    );
  }

  return data;
}


/* =========================================================
   COLLEGE DEPARTMENT HEAD MANAGEMENT
========================================================= */
export async function getCollegeDepartmentHeadManagement() {
  return apiRequest("/college/department-head-management");
}

export async function getCollegeDepartmentDirectory() {
  return apiRequest("/college/department-head-management/directory");
}

export async function assignCollegeDepartmentHead(departmentId, userId) {
  return apiRequest(`/college/department-head-management/${departmentId}`, {
    method: "PUT",
    body: JSON.stringify({ userId }),
  });
}
