
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiUrl } from "../services/apiConfig";
import {
  getClosedRegistrationMessage,
  getPenaltyRegistrationMessage,
} from "../utils/registrationWindowMessages";

/*
|--------------------------------------------------------------------------
| API helper
|--------------------------------------------------------------------------
*/

async function apiRequest(
  endpoint,
  options = {}
) {
  const token =
    localStorage.getItem(
      "sims_token"
    );

  const response =
    await fetch(
      apiUrl(endpoint),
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

/*
|--------------------------------------------------------------------------
| Registration Page
|--------------------------------------------------------------------------
*/

function Registration() {
  const user = JSON.parse(
    localStorage.getItem(
      "sims_user"
    ) || "null"
  );

  const role =
    user?.role || "";

  const isStudent =
    role === "STUDENT";

  const isStaff = [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
  ].includes(role);

  const [
    currentTerm,
    setCurrentTerm,
  ] = useState(null);

  const [
    sections,
    setSections,
  ] = useState([]);

  const [
    enrollments,
    setEnrollments,
  ] = useState([]);

  const [
    students,
    setStudents,
  ] = useState([]);

  const [
    selectedSectionId,
    setSelectedSectionId,
  ] = useState("");

  const [
    selectedStudentId,
    setSelectedStudentId,
  ] = useState("");

  const [
    search,
    setSearch,
  ] = useState("");

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    submitting,
    setSubmitting,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    success,
    setSuccess,
  ] = useState("");

  const [studentIdInput, setStudentIdInput] = useState("");
  const [semesterStudent, setSemesterStudent] = useState(null);
  const [semesterRegistration, setSemesterRegistration] = useState(null);
  const [courseProgress, setCourseProgress] = useState(null);
  const [semesterLookupLoading, setSemesterLookupLoading] = useState(false);
  const [semesterRegisterLoading, setSemesterRegisterLoading] = useState(false);
  const [semesterRegistrationMessage, setSemesterRegistrationMessage] = useState("");
  const [semesterRegistrationError, setSemesterRegistrationError] = useState("");
  const [enrollmentLoadWarning, setEnrollmentLoadWarning] = useState("");

  /*
  |--------------------------------------------------------------------------
  | Load current term
  |--------------------------------------------------------------------------
  */

  async function loadCurrentTerm() {
    return apiRequest(
      "/api/academic-terms/current"
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Load sections
  |--------------------------------------------------------------------------
  */

  async function loadSections(
    termId
  ) {
    const data =
      await apiRequest(
        `/api/course-sections?academicTermId=${termId}&status=OPEN`
      );

    return Array.isArray(
      data?.sections
    )
      ? data.sections
      : [];
  }

  /*
  |--------------------------------------------------------------------------
  | Load enrollments
  |--------------------------------------------------------------------------
  */

  async function loadEnrollments() {
    if (isStudent) {
      const data =
        await apiRequest(
          "/api/enrollments/me"
        );

      return Array.isArray(
        data?.enrollments
      )
        ? data.enrollments
        : [];
    }

    if (isStaff) {
      const data =
        await apiRequest(
          "/api/enrollments"
        );

      return Array.isArray(
        data?.enrollments
      )
        ? data.enrollments
        : [];
    }

    return [];
  }

  /*
  |--------------------------------------------------------------------------
  | Load students for staff
  |--------------------------------------------------------------------------
  */

  async function loadStudents() {
    if (!isStaff) {
      return [];
    }

    const data =
      await apiRequest(
        "/api/students"
      );

    return Array.isArray(data)
      ? data
      : data?.students ||
        data?.data ||
        [];
  }

  /*
  |--------------------------------------------------------------------------
  | Initial load
  |--------------------------------------------------------------------------
  */

  async function loadPage() {
    try {
      setLoading(true);
      setError("");

      const term =
        await loadCurrentTerm();

      setCurrentTerm(
        term
      );

      const results = await Promise.allSettled([
        loadSections(term.id),
        loadEnrollments(),
        loadStudents(),
      ]);

      if (results[0].status === "rejected") throw results[0].reason;
      const sectionData = results[0].value;
      let enrollmentData = [];
      if (results[1].status === "fulfilled") {
        enrollmentData = results[1].value;
        setEnrollmentLoadWarning("");
      } else if (isStudent) {
        setEnrollmentLoadWarning("Your existing course enrollments could not be loaded. You can still verify your Student ID below; if your profile is not linked to your account email, ask the Registrar to correct the student-account link.");
      } else {
        throw results[1].reason;
      }

      let studentData = [];
      if (results[2].status === "fulfilled") {
        studentData = results[2].value;
      } else if (isStaff) {
        throw results[2].reason;
      }

      setSections(
        sectionData
      );

      setEnrollments(
        enrollmentData
      );

      setStudents(
        studentData
      );

      if (
        !selectedStudentId &&
        isStaff
      ) {
        setSelectedStudentId(
          studentData[0]?.id
            ? String(
                studentData[0].id
              )
            : ""
        );
      }
    } catch (err) {
      console.error(err);

      setError(
        err?.message ||
          "Failed to load registration data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPage();
  }, []);

  /*
  |--------------------------------------------------------------------------
  | Existing current-term registrations
  |--------------------------------------------------------------------------
  */

  const currentEnrollments =
    useMemo(() => {
      if (!currentTerm) {
        return [];
      }

      return enrollments.filter((enrollment) => {
        const section = enrollment.courseSection;
        const academicTermId = section?.academicTermId ?? section?.academicTerm?.id;
        return Boolean(section && academicTermId != null &&
          String(academicTermId) === String(currentTerm.id) &&
          enrollment.status === "ENROLLED");
      });
    }, [
      enrollments,
      currentTerm,
    ]);

  const legacyEnrollments = useMemo(() => {
    if (!currentTerm || !isStudent) return [];
    return enrollments.filter((enrollment) => {
      const section = enrollment.courseSection;
      const academicTermId = section?.academicTermId ?? section?.academicTerm?.id;
      return enrollment.status === "ENROLLED" && academicTermId == null &&
        Number(enrollment.year) === Number(currentTerm.academicYear) &&
        String(enrollment.semester) === String(currentTerm.semester);
    });
  }, [enrollments, currentTerm, isStudent]);

  const currentCreditLoad =
    currentEnrollments.reduce(
      (
        total,
        enrollment
      ) =>
        total +
        Number(
          enrollment.course
            ?.creditHours || 0
        ),
      0
    );

  const lateEnrollments =
    currentEnrollments.filter(
      (enrollment) =>
        isStudent &&
        enrollment.isLateRegistration === true
    );

  const outstandingPenalty =
    lateEnrollments
      .filter(
        (enrollment) =>
          enrollment.penaltyStatus === "UNPAID"
      )
      .reduce(
        (total, enrollment) =>
          total + Number(enrollment.penaltyAmount || 0),
        0
      );

  const isCurrentTermRegistered =
    semesterRegistration?.status === "REGISTERED" &&
    Number(semesterRegistration.academicTermId) === Number(currentTerm?.id);
  const penaltyRegistrationClosed = Boolean(
    currentTerm?.penaltyRegistrationEnd &&
    new Date() > new Date(`${currentTerm.penaltyRegistrationEnd}T23:59:59`)
  );
  const registrationMessages = getClosedRegistrationMessage(currentTerm || {});

  /*
  |--------------------------------------------------------------------------
  | Search sections
  |--------------------------------------------------------------------------
  */

  const filteredSections =
    useMemo(() => {
      const value =
        search
          .trim()
          .toLowerCase();

      if (!value) {
        return sections;
      }

      return sections.filter(
        (section) => {
          const course =
            section.course;

          return (
            course?.courseCode
              ?.toLowerCase()
              .includes(value) ||
            course?.courseName
              ?.toLowerCase()
              .includes(value) ||
            section.sectionCode
              ?.toLowerCase()
              .includes(value) ||
            section.room
              ?.toLowerCase()
              .includes(value)
          );
        }
      );
    }, [
      search,
      sections,
    ]);

  /*
  |--------------------------------------------------------------------------
  | Selected section
  |--------------------------------------------------------------------------
  */

  const selectedSection =
    sections.find(
      (section) =>
        String(
          section.id
        ) ===
        String(
          selectedSectionId
        )
    );

  /*
  |--------------------------------------------------------------------------
  | Already registered course IDs
  |--------------------------------------------------------------------------
  */

  const registeredCourseIds =
    new Set(
      currentEnrollments.map(
        (enrollment) =>
          Number(
            enrollment.courseId
          )
      )
    );

  /*
  |--------------------------------------------------------------------------
  | Prerequisite status
  |--------------------------------------------------------------------------
  */

  function prerequisitePassed(
    prerequisiteId
  ) {
    return enrollments.some(
      (enrollment) =>
        Number(
          enrollment.courseId
        ) ===
          Number(
            prerequisiteId
          ) &&
        enrollment.grade &&
        Number(
          enrollment.grade
            .gradePoints
        ) >= 2.0
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Register
  |--------------------------------------------------------------------------
  */

  async function handleRegister() {
    if (!selectedSection) {
      setError(
        "Select a course section."
      );

      return;
    }

    const course =
      selectedSection.course;

    if (
      registeredCourseIds.has(
        Number(
          course.id
        )
      )
    ) {
      setError(
        `${course.courseCode} is already registered for this term.`
      );

      return;
    }

    if (
      Number(
        selectedSection.remainingSeats
      ) <= 0
    ) {
      setError(
        "This section is full."
      );

      return;
    }

    const newLoad =
      currentCreditLoad +
      Number(
        course.creditHours
      );

    if (newLoad > 21) {
      setError(
        `Maximum course load is 21 credits. Current load: ${currentCreditLoad} credits.`
      );

      return;
    }

    if (isStudent) {
      const prerequisites =
        course.prerequisites ||
        [];

      const missing =
        prerequisites.filter(
          (item) =>
            !prerequisitePassed(
              item.id
            )
        );

      if (
        missing.length > 0
      ) {
        setError(
          `Prerequisite not passed: ${missing
            .map(
              (item) =>
                item.courseCode
            )
            .join(", ")}.`
        );

        return;
      }
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const payload = {
        courseSectionId:
          Number(
            selectedSection.id
          ),
      };

      if (isStaff) {
        if (!selectedStudentId) {
          throw new Error(
            "Select a student."
          );
        }

        payload.studentId =
          Number(
            selectedStudentId
          );
      }

      const result =
        await apiRequest(
          "/api/enrollments",
          {
            method:
              "POST",

            body:
              JSON.stringify(
                payload
              ),
          }
        );

      setSuccess(
        result?.message ||
          "Course registration completed successfully."
      );

      setSelectedSectionId(
        ""
      );

      const refreshed =
        await loadEnrollments();

      setEnrollments(
        refreshed
      );

      const refreshedSections =
        await loadSections(
          currentTerm.id
        );

      setSections(
        refreshedSections
      );
    } catch (err) {
      console.error(err);

      setError(
        err?.message ||
          "Registration failed."
      );
    } finally {
      setSubmitting(
        false
      );
    }
  }

  async function handleSemesterIdLookup(event) {
    event.preventDefault();
    setSemesterRegistrationError("");
    setSemesterRegistrationMessage("");
    setSemesterStudent(null);
    setSemesterRegistration(null);
    setCourseProgress(null);

    if (!studentIdInput.trim()) {
      setSemesterRegistrationError("Enter the Student ID issued to you during Freshman registration.");
      return;
    }

    try {
      setSemesterLookupLoading(true);
      const result = await apiRequest("/api/registrations/semester/lookup", {
        method: "POST",
        body: JSON.stringify({ studentId: studentIdInput }),
      });
      setSemesterStudent(result?.student || null);
      setSemesterRegistration(result?.registration || null);
      setCourseProgress(result?.courseProgress || null);
      if (result?.term) setCurrentTerm(result.term);
      if (result?.registration?.status === "REGISTERED") {
        setSemesterRegistrationMessage(
          `You are registered for ${result.term?.academicYear || "this"} Semester ${result.term?.semester || "term"}.`
        );
      }
    } catch (err) {
      setSemesterRegistrationError(err?.message || "Could not verify this Student ID.");
    } finally {
      setSemesterLookupLoading(false);
    }
  }

  async function handleSemesterRegistration() {
    if (!semesterStudent) {
      setSemesterRegistrationError("Verify your Student ID before continuing.");
      return;
    }

    try {
      setSemesterRegisterLoading(true);
      setSemesterRegistrationError("");
      setSemesterRegistrationMessage("");
      const result = await apiRequest("/api/registrations/semester/register", {
        method: "POST",
        body: JSON.stringify({ studentId: studentIdInput }),
      });
      setSemesterRegistration(result?.registration || null);
      setSemesterStudent(result?.student || semesterStudent);
      if (result?.term) setCurrentTerm(result.term);
      setSemesterRegistrationMessage(
        result?.message || "Semester registration completed successfully."
      );
    } catch (err) {
      setSemesterRegistrationError(err?.message || "Semester registration failed.");
    } finally {
      setSemesterRegisterLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Drop
  |--------------------------------------------------------------------------
  */

  async function handleDrop(
    enrollment
  ) {
    if (
      enrollment.grade
    ) {
      setError(
        "A graded enrollment cannot be dropped."
      );

      return;
    }

    const confirmed =
      window.confirm(
        `Withdraw ${enrollment.course?.courseCode} from the current registration?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      await apiRequest(
        `/api/enrollments/${enrollment.id}`,
        {
          method:
            "PUT",

          body:
            JSON.stringify({
              status:
                "DROPPED",
            }),
        }
      );

      setSuccess(
        "Course registration was dropped."
      );

      const refreshed =
        await loadEnrollments();

      setEnrollments(
        refreshed
      );

      const refreshedSections =
        await loadSections(
          currentTerm.id
        );

      setSections(
        refreshedSections
      );
    } catch (err) {
      console.error(err);

      setError(
        err?.message ||
          "Failed to drop course."
      );
    }
  }

  return (
    <div
      style={{
        padding:
          "24px",
        maxWidth:
          "1500px",
        margin:
          "0 auto",
      }}
    >
      <div
        style={{
          marginBottom:
            "24px",
        }}
      >
        <h1
          style={{
            margin:
              "0 0 8px",
          }}
        >
          Course Registration
        </h1>

        <p
          style={{
            margin: 0,
            color:
              "#6b7280",
          }}
        >
          Register for available
          course sections in the
          current academic term.
        </p>
      </div>

      {error && (
        <div
          style={
            errorStyle
          }
        >
          {error}
        </div>
      )}

      {success && (
        <div
          style={
            successStyle
          }
        >
          {success}
        </div>
      )}

      {loading ? (
        <section
          style={
            panelStyle
          }
        >
          Loading registration
          information...
        </section>
      ) : (
        <>
          {/* ============================================================
              LATE REGISTRATION WARNING BANNER (shown when reg period closed)
          ============================================================ */}
          {currentTerm && isStudent && (() => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const regEnd = currentTerm.registrationEnd
              ? new Date(currentTerm.registrationEnd)
              : null;
            if (regEnd) regEnd.setHours(0, 0, 0, 0);
            const isLate = regEnd && today > regEnd;
            if (penaltyRegistrationClosed) {
              return (
                <div style={{ padding: "16px 20px", marginBottom: "20px", background: "#fee2e2", border: "2px solid #fca5a5", borderRadius: "10px", color: "#991b1b" }}>
                  <strong>Registration closed</strong>
                  <div style={{ marginTop: "6px", lineHeight: 1.6 }}>
                    {registrationMessages.regularEnd} {registrationMessages.penaltyPeriod} {registrationMessages.closed}
                  </div>
                </div>
              );
            }
            if (!isLate) return null;
            const daysLate = Math.ceil((today - regEnd) / (1000 * 60 * 60 * 24));
            const penalty = daysLate * 100;
            const penaltyMessages = getPenaltyRegistrationMessage({
              ...currentTerm,
              daysLate,
              penaltyAmount: penalty,
              penaltyPerDay: 100,
            });
            return (
              <div style={{
                padding: "16px 20px",
                marginBottom: "20px",
                background: "#fff7ed",
                border: "2px solid #f97316",
                borderRadius: "10px",
                display: "flex",
                gap: "14px",
                alignItems: "flex-start",
              }}>
                <span style={{ fontSize: "28px", lineHeight: 1 }}>⚠️</span>
                <div>
                  <div style={{ fontWeight: "700", fontSize: "16px", color: "#9a3412", marginBottom: "6px" }}>
                    {penaltyMessages.title}
                  </div>
                  <div style={{ color: "#7c2d12", fontSize: "14px", lineHeight: 1.6 }}>
                    {penaltyMessages.regularEnd}<br />
                    {penaltyMessages.penaltyPeriod}<br />
                    {penaltyMessages.lateDays}<br />
                    <strong style={{ fontSize: "16px" }}>{penaltyMessages.fee}</strong><br />
                    <span style={{ fontStyle: "italic" }}>You can still register during this period, but you must pay the penalty to the Registrar's office.</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Student penalty details for completed late registrations */}
          {isStudent && lateEnrollments.length > 0 && (
            <section
              style={{
                ...panelStyle,
                background: "#fff7ed",
                border: "1px solid #fdba74",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "16px",
                  flexWrap: "wrap",
                  marginBottom: "14px",
                }}
              >
                <div>
                  <h2 style={{ margin: "0 0 6px", color: "#9a3412" }}>
                    My Late Registration Penalties
                  </h2>
                  <p style={{ margin: 0, color: "#7c2d12" }}>
                    These fees were created when you registered after the official deadline.
                    Please pay any unpaid amount at the Registrar's office.
                  </p>
                </div>
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: "8px",
                    background: "#ffedd5",
                    color: "#9a3412",
                    fontWeight: "700",
                    whiteSpace: "nowrap",
                  }}
                >
                  Outstanding: {outstandingPenalty.toLocaleString()} ETB
                </div>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={{ ...tableStyle, background: "#fff" }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Course</th>
                      <th style={thStyle}>Registered On</th>
                      <th style={thStyle}>Days Late</th>
                      <th style={thStyle}>Penalty Fee</th>
                      <th style={thStyle}>Payment Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lateEnrollments.map((enrollment) => {
                      const status = String(
                        enrollment.penaltyStatus || "UNPAID"
                      ).toUpperCase();
                      const statusColor =
                        status === "PAID"
                          ? "#166534"
                          : status === "WAIVED"
                          ? "#4b5563"
                          : "#b91c1c";

                      return (
                        <tr key={enrollment.id}>
                          <td style={tdStyle}>
                            <strong>{enrollment.course?.courseCode}</strong>
                            <div style={{ fontSize: "12px", color: "#6b7280" }}>
                              {enrollment.course?.courseName}
                            </div>
                          </td>
                          <td style={tdStyle}>
                            {enrollment.enrollmentDate
                              ? new Date(enrollment.enrollmentDate).toLocaleDateString()
                              : "—"}
                          </td>
                          <td style={tdStyle}>
                            {enrollment.daysLate} day{Number(enrollment.daysLate) === 1 ? "" : "s"}
                          </td>
                          <td style={{ ...tdStyle, fontWeight: "700", color: statusColor }}>
                            {Number(enrollment.penaltyAmount || 0).toLocaleString()} ETB
                          </td>
                          <td style={{ ...tdStyle, fontWeight: "700", color: statusColor }}>
                            {status}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Current term */}
          <section
            style={
              panelStyle
            }
          >
            <h2>
              Current Academic Term
            </h2>

            {currentTerm ? (
              <div
                style={{
                  display:
                    "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(190px, 1fr))",
                  gap:
                    "12px",
                }}
              >
                <InfoCard
                  title="Academic Year"
                  value={
                    currentTerm
                      .academicYear
                  }
                />

                <InfoCard
                  title="Semester"
                  value={
                    currentTerm
                      .semester
                  }
                />

                <InfoCard
                  title="Term Status"
                  value={
                    currentTerm
                      .termStatus
                  }
                />

                <InfoCard
                  title="Registration"
                  value={
                    currentTerm
                      .registrationStatus
                  }
                />

                <InfoCard
                  title="Current Credit Load"
                  value={`${currentCreditLoad} / 21`}
                />
              </div>
            ) : (
              <p>
                No current academic
                term is available.
              </p>
            )}
          </section>

          {isStudent && (
            <section style={panelStyle}>
              <h2 style={{ marginTop: 0 }}>Semester Registration</h2>
              <p style={{ color: "#64748b", lineHeight: 1.6 }}>
                Enter the Student ID issued to you during Freshman registration. SIMS verifies it against your signed-in account and fetches your saved academic details.
              </p>

              {enrollmentLoadWarning && (
                <div style={{ ...errorStyle, marginBottom: "14px" }}>{enrollmentLoadWarning}</div>
              )}

              {semesterRegistrationError && (
                <div style={errorStyle}>{semesterRegistrationError}</div>
              )}
              {semesterRegistrationMessage && (
                <div style={successStyle}>{semesterRegistrationMessage}</div>
              )}

              <form
                onSubmit={handleSemesterIdLookup}
                style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: semesterStudent ? "18px" : 0 }}
              >
                <input
                  type="text"
                  value={studentIdInput}
                  onChange={(event) => {
                    setStudentIdInput(event.target.value);
                    setSemesterStudent(null);
                    setSemesterRegistration(null);
                    setCourseProgress(null);
                    setSemesterRegistrationMessage("");
                    setSemesterRegistrationError("");
                  }}
                  placeholder="Enter your Student ID"
                  autoComplete="off"
                  maxLength={50}
                  disabled={semesterLookupLoading}
                  aria-label="Student ID issued during Freshman registration"
                  style={{ ...inputStyle, minWidth: "240px", flex: "1 1 280px" }}
                />
                <button
                  type="submit"
                  disabled={semesterLookupLoading}
                  style={{ ...primaryButton, opacity: semesterLookupLoading ? 0.7 : 1 }}
                >
                  {semesterLookupLoading ? "Verifying…" : "Fetch My Details"}
                </button>
              </form>

              {semesterStudent && (
                <>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
                      gap: "12px",
                      marginBottom: "18px",
                    }}
                  >
                    <InfoCard title="Student ID" value={semesterStudent.studentId} />
                    <InfoCard title="Student Name" value={semesterStudent.fullName} />
                    <InfoCard title="Department" value={semesterStudent.department?.name || "Not assigned"} />
                    <InfoCard
                      title="CGPA"
                      value={semesterStudent.cgpa == null ? "Not available" : Number(semesterStudent.cgpa).toFixed(2)}
                    />
                    <InfoCard title="Program" value={semesterStudent.program?.name || semesterStudent.departmentProgram || semesterStudent.department?.program || "Not assigned"} />
                    <InfoCard title="Year Level" value={semesterStudent.yearLevel || "Not assigned"} />
                    <InfoCard title="Curriculum" value={semesterStudent.curriculum?.name || "Not assigned"} />
                  </div>

                  <div
                    style={{
                      margin: "0 0 18px",
                      padding: "18px",
                      borderRadius: "14px",
                      border: `1px solid ${courseProgress?.status === "ALL_GRADES_APPROVED" ? "#86efac" : courseProgress?.status === "GRADES_PENDING" ? "#fcd34d" : "#cbd5e1"}`,
                      background: courseProgress?.status === "ALL_GRADES_APPROVED" ? "#f0fdf4" : courseProgress?.status === "GRADES_PENDING" ? "#fffbeb" : "#f8fafc",
                    }}
                  >
                    <h3 style={{ margin: "0 0 8px", color: "#0f172a" }}>Your previous semester status</h3>
                    {courseProgress?.status === "NO_PREVIOUS_SLIP" || courseProgress?.status === "NO_CURRENT_TERM" ? (
                      <p style={{ margin: 0, color: "#475569", lineHeight: 1.6 }}>
                        {courseProgress.message} This page cannot confirm your previous course load or grades, so please contact your Department Head or Registrar to check your record.
                      </p>
                    ) : courseProgress ? (
                      <>
                        <p style={{ margin: "0 0 12px", color: "#334155", lineHeight: 1.6 }}>
                          The latest earlier Department Head course slip found is for <strong>{courseProgress.academicYear}, Semester {courseProgress.semester}</strong> (Year {courseProgress.yearLevel}). It lists <strong>{courseProgress.totalCourses} courses</strong> totaling <strong>{courseProgress.totalCreditHours} credit hours</strong>. Official grades are approved for <strong>{courseProgress.gradedCourses} of {courseProgress.totalCourses} courses</strong> ({courseProgress.gradedCreditHours} credit hours); <strong>{courseProgress.pendingCourses} course(s)</strong> still need an approved grade. SIMS records <strong>{courseProgress.passedCourses} passed courses</strong> totaling <strong>{courseProgress.passedCreditHours} passed credit hours</strong>.
                        </p>
                        <p style={{ margin: "0 0 12px", color: "#475569", fontSize: "13px", lineHeight: 1.55 }}>
                          “Approved” means the grade has been finalized in SIMS. “Passed credit hours” count only approved grades with at least 2.00 grade points and a non-F letter grade. Your assigned course-slip load is not the same as completed/passed credits. Semester registration is separately subject to the CGPA and registration-window rules.
                        </p>
                        <div style={{ overflowX: "auto" }}>
                          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                            <thead>
                              <tr style={{ textAlign: "left", color: "#475569", borderBottom: "1px solid #cbd5e1" }}>
                                <th style={{ padding: "8px 6px" }}>Course</th>
                                <th style={{ padding: "8px 6px" }}>Credits</th>
                                <th style={{ padding: "8px 6px" }}>Grade status</th>
                                <th style={{ padding: "8px 6px" }}>Final grade</th>
                                <th style={{ padding: "8px 6px" }}>Credit outcome</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(courseProgress.courses || []).map((course) => (
                                <tr key={course.courseId} style={{ borderBottom: "1px solid #e2e8f0" }}>
                                  <td style={{ padding: "8px 6px" }}><strong>{course.courseCode}</strong> · {course.courseName}</td>
                                  <td style={{ padding: "8px 6px" }}>{course.creditHours}</td>
                                  <td style={{ padding: "8px 6px", color: course.gradeStatus === "APPROVED" ? "#166534" : "#92400e", fontWeight: 650 }}>
                                    {course.gradeStatus === "APPROVED" ? "Approved" : "Not yet approved"}
                                  </td>
                                  <td style={{ padding: "8px 6px" }}>{course.letterGrade || "Pending"}</td>
                                  <td style={{ padding: "8px 6px" }}>
                                    {course.gradeStatus !== "APPROVED" ? "Not yet counted" : course.letterGrade !== "F" && Number(course.gradePoints) >= 2 ? "Passed" : "Not passed"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {courseProgress.pendingCourses > 0 && (
                          <p style={{ margin: "12px 0 0", color: "#92400e", fontWeight: 600 }}>
                            Some grades are still pending. Contact the relevant instructor or Department Head if this does not match your situation. The system will also check your CGPA eligibility when you register.
                          </p>
                        )}
                        {courseProgress.allGradesApproved && (
                          <p style={{ margin: "12px 0 0", color: "#166534", fontWeight: 650 }}>
                            Every course listed on this previous-semester slip has an approved grade recorded.
                          </p>
                        )}
                      </>
                    ) : (
                      <p style={{ margin: 0, color: "#475569" }}>Fetch your details to check the course slip and grade status from your latest earlier semester.</p>
                    )}
                  </div>

                  {isCurrentTermRegistered ? (
                    <div style={{ color: "#166534", fontWeight: 700 }}>
                      Registered for {currentTerm?.academicYear} Semester {currentTerm?.semester}. Your Department Head can now include you when generating course slips for this term.
                    </div>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={handleSemesterRegistration}
                        disabled={
                          semesterRegisterLoading ||
                          !currentTerm ||
                          penaltyRegistrationClosed ||
                          courseProgress?.pendingCourses > 0 ||
                          courseProgress?.status === "NO_PREVIOUS_SLIP" ||
                          courseProgress?.status === "NO_CURRENT_TERM"
                        }
                        style={{
                          ...primaryButton,
                          opacity: semesterRegisterLoading || !currentTerm || penaltyRegistrationClosed || courseProgress?.pendingCourses > 0 || courseProgress?.status === "NO_PREVIOUS_SLIP" || courseProgress?.status === "NO_CURRENT_TERM" ? 0.6 : 1,
                        }}
                      >
                        {semesterRegisterLoading ? "Registering…" : "Register for This Semester"}
                      </button>
                      <span style={{ color: "#64748b", fontSize: "13px" }}>
                        {currentTerm
                          ? `${currentTerm.academicYear} · Semester ${currentTerm.semester} · Registration ${currentTerm.registrationStatus || "CLOSED"}`
                          : "No current academic term is available."}
                      </span>
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* Staff student selection */}
          {isStaff && (
            <section
              style={
                panelStyle
              }
            >
              <h2>
                Student
              </h2>

              <select
                value={
                  selectedStudentId
                }
                onChange={(event) =>
                  setSelectedStudentId(
                    event.target.value
                  )
                }
                style={
                  inputStyle
                }
              >
                <option value="">
                  Select student
                </option>

                {students.map(
                  (student) => (
                    <option
                      key={
                        student.id
                      }
                      value={
                        student.id
                      }
                    >
                      {
                        student.studentId
                      }{" "}
                      —{" "}
                      {
                        student.firstName
                      }{" "}
                      {
                        student.lastName
                      }
                    </option>
                  )
                )}
              </select>
            </section>
          )}

          {isStudent && !isCurrentTermRegistered && (
            <section style={{ ...panelStyle, background: "#eff6ff", borderColor: "#bfdbfe" }}>
              <h2 style={{ marginTop: 0, color: "#1e3a8a" }}>Register for the semester first</h2>
              <p style={{ marginBottom: 0, color: "#1e40af", lineHeight: 1.6 }}>
                Verify your Student ID and complete Semester Registration above. Course selection and Department Head course-slip eligibility are enabled only after your registration for this term is recorded.
              </p>
            </section>
          )}

          {/* Search */}
          <section
            style={
              panelStyle
            }
          >
            <input
              type="text"
              value={
                search
              }
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
              placeholder="Search course code, course name, section or room..."
              style={{
                ...inputStyle,
                width:
                  "100%",
                boxSizing:
                  "border-box",
              }}
            />
          </section>

          {/* Available sections */}
          <section
            style={
              panelStyle
            }
          >
            <h2>
              Available Course Sections
            </h2>

            {filteredSections.length ===
            0 ? (
              <div
                style={
                  emptyStyle
                }
              >
                No open course
                sections are
                available.
              </div>
            ) : (
              <div
                style={{
                  overflowX:
                    "auto",
                }}
              >
                <table
                  style={
                    tableStyle
                  }
                >
                  <thead>
                    <tr>
                      <th
                        style={
                          thStyle
                        }
                      >
                        Course
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Section
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Credits
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Faculty
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Schedule
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Seats
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredSections.map(
                      (
                        section
                      ) => {
                        const alreadyRegistered =
                          registeredCourseIds.has(
                            Number(
                              section
                                .course
                                ?.id
                            )
                          );

                        const selected =
                          String(
                            selectedSectionId
                          ) ===
                          String(
                            section.id
                          );

                        return (
                          <tr
                            key={
                              section.id
                            }
                          >
                            <td
                              style={
                                tdStyle
                              }
                            >
                              <strong>
                                {
                                  section
                                    .course
                                    ?.courseCode
                                }
                              </strong>

                              <div
                                style={{
                                  fontSize:
                                    "12px",
                                  color:
                                    "#6b7280",
                                }}
                              >
                                {
                                  section
                                    .course
                                    ?.courseName
                                }
                              </div>
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {
                                section.sectionCode
                              }
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {
                                section
                                  .course
                                  ?.creditHours
                              }
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {section.faculty
                                ? `${section.faculty.firstName} ${section.faculty.lastName}`
                                : "Unassigned"}
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {section.dayOfWeek ||
                                "TBA"}

                              {section.startTime &&
                              section.endTime
                                ? ` ${String(
                                    section.startTime
                                  ).slice(
                                    0,
                                    5
                                  )} - ${String(
                                    section.endTime
                                  ).slice(
                                    0,
                                    5
                                  )}`
                                : ""}
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              {section.enrolledCount ||
                                0}{" "}
                              /{" "}
                              {
                                section.capacity
                              }

                              <div
                                style={{
                                  fontSize:
                                    "11px",
                                  color:
                                    Number(
                                      section.remainingSeats
                                    ) <=
                                    0
                                      ? "#991b1b"
                                      : "#166534",
                                }}
                              >
                                {
                                  section.remainingSeats
                                }{" "}
                                remaining
                              </div>
                            </td>

                            <td
                              style={
                                tdStyle
                              }
                            >
                              <button
                                type="button"
                                disabled={
                                  alreadyRegistered ||
                                  (isStudent && !isCurrentTermRegistered) ||
                                  Number(
                                    section.remainingSeats
                                  ) <=
                                    0
                                }
                                onClick={() =>
                                  setSelectedSectionId(
                                    section.id
                                  )
                                }
                                style={{
                                  ...smallButton,
                                  background:
                                    selected
                                      ? "#2563eb"
                                      : "#fff",
                                  color:
                                    selected
                                      ? "#fff"
                                      : alreadyRegistered
                                      ? "#9ca3af"
                                      : "#374151",
                                }}
                              >
                                {alreadyRegistered
                                  ? "Registered"
                                  : selected
                                  ? "Selected"
                                  : "Select"}
                              </button>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Selected section */}
          {selectedSection && (
            <section
              style={
                panelStyle
              }
            >
              <h2>
                Registration Summary
              </h2>

              <div
                style={{
                  padding:
                    "15px",
                  background:
                    "#f9fafb",
                  border:
                    "1px solid #e5e7eb",
                  borderRadius:
                    "8px",
                  marginBottom:
                    "15px",
                }}
              >
                <strong>
                  {
                    selectedSection
                      .course
                      ?.courseCode
                  }
                </strong>

                {" — "}

                {
                  selectedSection
                    .course
                    ?.courseName
                }

                <div
                  style={{
                    marginTop:
                      "7px",
                    color:
                      "#6b7280",
                  }}
                >
                  Section{" "}
                  {
                    selectedSection.sectionCode
                  }

                  {" • "}

                  {
                    selectedSection
                      .course
                      ?.creditHours
                  }{" "}
                  credits
                </div>
              </div>

              {isStudent &&
                selectedSection
                  .course
                  ?.prerequisites
                  ?.length >
                  0 && (
                  <div
                    style={{
                      marginBottom:
                        "15px",
                    }}
                  >
                    <strong>
                      Prerequisites
                    </strong>

                    {selectedSection.course.prerequisites.map(
                      (
                        prerequisite
                      ) => {
                        const passed =
                          prerequisitePassed(
                            prerequisite.id
                          );

                        return (
                          <div
                            key={
                              prerequisite.id
                            }
                            style={{
                              padding:
                                "7px 0",
                              color:
                                passed
                                  ? "#166534"
                                  : "#991b1b",
                            }}
                          >
                            {
                              prerequisite.courseCode
                            }{" "}
                            —{" "}
                            {passed
                              ? "PASSED"
                              : "NOT PASSED"}
                          </div>
                        );
                      }
                    )}
                  </div>
                )}

              <p>
                Current credit load:
                <strong>
                  {" "}
                  {currentCreditLoad}
                  {" "}
                  / 21
                </strong>
              </p>

              <p>
                After registration:
                <strong>
                  {" "}
                  {currentCreditLoad +
                    Number(
                      selectedSection
                        .course
                        ?.creditHours ||
                        0
                    )}
                  {" "}
                  credits
                </strong>
              </p>

              <button
                type="button"
                onClick={
                  handleRegister
                }
                disabled={
                  submitting ||
                  (isStudent && (!isCurrentTermRegistered || penaltyRegistrationClosed))
                }
                style={{
                  ...primaryButton,
                  opacity:
                    submitting || (isStudent && (!isCurrentTermRegistered || penaltyRegistrationClosed))
                      ? 0.7
                      : 1,
                }}
              >
                {submitting
                  ? "Registering..."
                  : "Complete Registration"}
              </button>
            </section>
          )}

          {/* Current registrations */}
          <section
            style={
              panelStyle
            }
          >
            <h2>
              Current Registrations
            </h2>

            {currentEnrollments.length ===
            0 ? (
              <div
                style={
                  emptyStyle
                }
              >
                No courses are
                currently registered.
              </div>
            ) : (
              <div
                style={{
                  overflowX:
                    "auto",
                }}
              >
                <table
                  style={
                    tableStyle
                  }
                >
                  <thead>
                    <tr>
                      <th
                        style={
                          thStyle
                        }
                      >
                        Course
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Section
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Credits
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Faculty
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Status
                      </th>

                      <th
                        style={
                          thStyle
                        }
                      >
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {currentEnrollments.map(
                      (
                        enrollment
                      ) => (
                        <tr
                          key={
                            enrollment.id
                          }
                        >
                          <td
                            style={
                              tdStyle
                            }
                          >
                            {
                              enrollment
                                .course
                                ?.courseCode
                            }

                            <div
                              style={{
                                fontSize:
                                  "12px",
                                color:
                                  "#6b7280",
                              }}
                            >
                              {
                                enrollment
                                  .course
                                  ?.courseName
                              }
                            </div>
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            {enrollment
                              .courseSection
                              ?.sectionCode ||
                              "Legacy"}
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            {
                              enrollment
                                .course
                                ?.creditHours
                            }
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            {enrollment
                              .courseSection
                              ?.faculty
                              ? `${enrollment.courseSection.faculty.firstName} ${enrollment.courseSection.faculty.lastName}`
                              : "Unassigned"}
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            {
                              enrollment.status
                            }
                          </td>

                          <td
                            style={
                              tdStyle
                            }
                          >
                            {!enrollment.grade && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDrop(
                                    enrollment
                                  )
                                }
                                style={
                                  dangerButton
                                }
                              >
                                Drop
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {legacyEnrollments.length > 0 && (
            <section style={panelStyle}>
              <h2>Legacy Enrollments — Not Linked to This Term</h2>
              <p style={{ color: "#64748b", marginTop: 0 }}>
                These saved records have no course section linked to {currentTerm.academicYear} · Semester {currentTerm.semester}.
                They are retained for reference and are not included in the current credit load or current registration list.
                Please contact the Registrar or Department Head to reconcile them before relying on them as current-term registrations.
              </p>
              <div style={{ overflowX: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Course</th>
                      <th style={thStyle}>Recorded Semester</th>
                      <th style={thStyle}>Recorded Year</th>
                      <th style={thStyle}>Credits</th>
                      <th style={thStyle}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {legacyEnrollments.map((enrollment) => (
                      <tr key={`legacy-${enrollment.id}`}>
                        <td style={tdStyle}>
                          <strong>{enrollment.course?.courseCode || "—"}</strong>
                          <div style={{ fontSize: "12px", color: "#6b7280" }}>
                            {enrollment.course?.courseName || "Unknown course"}
                          </div>
                        </td>
                        <td style={tdStyle}>{enrollment.semester || "—"}</td>
                        <td style={tdStyle}>{enrollment.year || "—"}</td>
                        <td style={tdStyle}>{enrollment.course?.creditHours ?? "—"}</td>
                        <td style={tdStyle}>{enrollment.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Components
|--------------------------------------------------------------------------
*/

function InfoCard({
  title,
  value,
}) {
  return (
    <div
      style={{
        padding:
          "15px",
        background:
          "#f9fafb",
        border:
          "1px solid #e5e7eb",
        borderRadius:
          "8px",
      }}
    >
      <div
        style={{
          fontSize:
            "12px",
          color:
            "#6b7280",
          marginBottom:
            "5px",
        }}
      >
        {title}
      </div>

      <strong>
        {value}
      </strong>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Styles
|--------------------------------------------------------------------------
*/

const panelStyle = {
  background:
    "#fff",
  padding:
    "22px",
  borderRadius:
    "10px",
  marginBottom:
    "20px",
  border:
    "1px solid #e5e7eb",
  boxShadow:
    "0 2px 6px rgba(0,0,0,0.04)",
};

const inputStyle = {
  padding:
    "10px 12px",
  border:
    "1px solid #d1d5db",
  borderRadius:
    "6px",
  fontSize:
    "14px",
  background:
    "#fff",
};

const primaryButton = {
  padding:
    "10px 17px",
  border:
    "none",
  borderRadius:
    "6px",
  background:
    "#2563eb",
  color:
    "#fff",
  fontWeight:
    "700",
  cursor:
    "pointer",
};

const smallButton = {
  padding:
    "7px 11px",
  border:
    "1px solid #d1d5db",
  borderRadius:
    "5px",
  background:
    "#fff",
  color:
    "#374151",
  fontWeight:
    "600",
  cursor:
    "pointer",
};

const dangerButton = {
  padding:
    "7px 11px",
  border:
    "1px solid #fecaca",
  borderRadius:
    "5px",
  background:
    "#fff",
  color:
    "#991b1b",
  fontWeight:
    "600",
  cursor:
    "pointer",
};

const tableStyle = {
  width:
    "100%",
  borderCollapse:
    "collapse",
};

const thStyle = {
  textAlign:
    "left",
  padding:
    "12px",
  background:
    "#f9fafb",
  borderBottom:
    "1px solid #d1d5db",
  whiteSpace:
    "nowrap",
};

const tdStyle = {
  padding:
    "12px",
  borderBottom:
    "1px solid #e5e7eb",
  verticalAlign:
    "top",
};

const errorStyle = {
  padding:
    "13px 16px",
  marginBottom:
    "16px",
  borderRadius:
    "8px",
  background:
    "#fee2e2",
  color:
    "#991b1b",
  border:
    "1px solid #fecaca",
};

const successStyle = {
  padding:
    "13px 16px",
  marginBottom:
    "16px",
  borderRadius:
    "8px",
  background:
    "#dcfce7",
  color:
    "#166534",
  border:
    "1px solid #bbf7d0",
};

const emptyStyle = {
  padding:
    "30px",
  textAlign:
    "center",
  color:
    "#6b7280",
};

export default Registration;
