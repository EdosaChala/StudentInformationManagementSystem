
import { useEffect, useMemo, useState } from "react";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";
import { useNavigate } from "react-router-dom";
import {
  getGrades,
  createGrade,
  updateGrade,
  getEnrollments,
  getMyEnrollments,
  getMyTranscript,
  getMyFacultyAssignments,
  getStudents
} from "../services/api";

const GRADE_OPTIONS = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D",
  "F"
];

const GRADE_POINTS = {
  "A+": 4.0,
  A: 4.0,
  "A-": 3.75,
  "B+": 3.5,
  B: 3.0,
  "B-": 2.75,
  "C+": 2.5,
  C: 2.0,
  "C-": 1.75,
  D: 1.0,
  F: 0.0
};

function getEnrollmentAcademicTerm(enrollment) {
  const section = enrollment?.courseSection || {};
  const term = section.academicTerm || {};
  const rawYear = term.academicYear ?? section.academicYear ??
    enrollment?.academicYear ?? enrollment?.year;
  const numericYear = Number(rawYear);
  // Enrollment.year may be the student's year level (e.g. 1), not a calendar year.
  const academicYear = rawYear !== undefined && rawYear !== null && rawYear !== "" &&
    !(Number.isFinite(numericYear) && numericYear > 0 && numericYear < 1000)
    ? String(rawYear)
    : "";
  const semester = term.semester ?? section.semester ?? enrollment?.semester ?? "";
  const termId = term.id ?? section.academicTermId;

  return { academicYear, semester: String(semester), termId };
}

function deduplicateStudentEnrollments(enrollments) {
  const unique = [];

  enrollments.forEach((enrollment) => {
    const course = enrollment?.course || {};
    const courseKey = course.id ?? course.courseCode ?? enrollment?.courseId ?? "unknown";
    const { academicYear, semester, termId } = getEnrollmentAcademicTerm(enrollment);
    const sameCourseTermIndex = unique.findIndex((existing) => {
      const existingCourse = existing?.course || {};
      const existingCourseKey = existingCourse.id ?? existingCourse.courseCode ?? existing?.courseId ?? "unknown";
      const existingTerm = getEnrollmentAcademicTerm(existing);
      if (String(existingCourseKey) !== String(courseKey) || existingTerm.semester !== semester) return false;
      if (termId && existingTerm.termId) return String(termId) === String(existingTerm.termId);
      return !academicYear || !existingTerm.academicYear || academicYear === existingTerm.academicYear;
    });

    if (sameCourseTermIndex < 0) {
      unique.push(enrollment);
      return;
    }

    const current = unique[sameCourseTermIndex];
    const hasGrade = (item) => Boolean(item?.grade?.letterGrade || item?.grade?.gradePoints != null);
    const timestamp = (item) => new Date(item?.updatedAt || item?.createdAt || 0).getTime();
    const currentTerm = getEnrollmentAcademicTerm(current);
    const currentHasBetterTerm = Boolean(currentTerm.termId || currentTerm.academicYear);
    const incomingHasBetterTerm = Boolean(termId || academicYear);
    const keepIncoming = (!hasGrade(current) && hasGrade(enrollment)) ||
      (hasGrade(current) === hasGrade(enrollment) &&
        ((incomingHasBetterTerm && !currentHasBetterTerm) ||
          (incomingHasBetterTerm === currentHasBetterTerm && timestamp(enrollment) > timestamp(current))));
    const preferred = keepIncoming ? enrollment : current;
    const other = keepIncoming ? current : enrollment;
    const merged = {
      ...other,
      ...preferred,
      grade: hasGrade(current) ? current.grade : enrollment.grade || current.grade,
    };
    const canonicalAcademicYear = currentTerm.academicYear || academicYear;
    if (canonicalAcademicYear) merged.academicYear = canonicalAcademicYear;
    unique[sameCourseTermIndex] = {
      ...merged,
    };
  });

  return unique;
}

function getStudentEnrollmentsWithAcademicYears(enrollments) {
  const unique = deduplicateStudentEnrollments(enrollments);
  return unique.map((enrollment) => {
    const term = getEnrollmentAcademicTerm(enrollment);
    if (term.academicYear) return enrollment;

    const termMatches = unique
      .map((candidate) => ({ candidate, term: getEnrollmentAcademicTerm(candidate) }))
      .filter(({ term: candidateTerm }) => candidateTerm.academicYear && (
        term.termId && candidateTerm.termId && String(term.termId) === String(candidateTerm.termId)
      ));
    const matchingTerms = termMatches.length > 0
      ? termMatches
      : unique
        .map((candidate) => ({ candidate, term: getEnrollmentAcademicTerm(candidate) }))
        .filter(({ term: candidateTerm }) => candidateTerm.academicYear && candidateTerm.semester === term.semester);
    const candidateYears = [...new Set(matchingTerms.map(({ term: candidateTerm }) => candidateTerm.academicYear))];
    const inferredYear = candidateYears.length === 1 ? candidateYears[0] : "";

    return inferredYear ? { ...enrollment, academicYear: inferredYear } : enrollment;
  });
}

function enrollmentMatchesCourseAssignment(enrollment, course) {
  const enrollmentCourseId = Number(
    enrollment?.courseId || enrollment?.course?.id
  );
  if (enrollmentCourseId !== Number(course?.id)) return false;
  if (course?.courseLevelAssigned) return true;

  const assignedSectionIds = (course?.sections || [])
    .map((section) => Number(section.id))
    .filter(Number.isInteger);
  if (assignedSectionIds.length === 0) return true;

  const enrollmentSectionId = Number(
    enrollment?.courseSectionId || enrollment?.courseSection?.id
  );
  // Retain legacy sectionless enrollments; the server includes these only
  // when the matching course has an assigned section.
  return !Number.isInteger(enrollmentSectionId) ||
    assignedSectionIds.includes(enrollmentSectionId);
}

function Grades() {
  const navigate = useNavigate();
  const currentUser = JSON.parse(
    localStorage.getItem("sims_user") || "null"
  );

  const role = currentUser?.role || "";

  const isStudent = role === "STUDENT";
  const isFaculty = role === "LECTURE";
  // Department Heads have read-only access to grade records.
  // Grade entry and changes belong to Faculty through the governed workflow.
  const canChangeGrades = false;
  const canViewAllGrades = [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE"
  ].includes(role);
  const showLatestCourseGrades = role === "ADMIN" || role === "REGISTRAR";
  const showLatestCourseTermGrades = role === "LECTURE";

  const [grades, setGrades] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [assignedCourses, setAssignedCourses] = useState([]);
  const [departmentStudents, setDepartmentStudents] = useState([]);
  const [studentEnrollments, setStudentEnrollments] = useState([]);
  const [transcript, setTranscript] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");

  const [showEntryForm, setShowEntryForm] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState("");

  const [selectedEnrollmentId, setSelectedEnrollmentId] =
    useState("");

  const [selectedGrade, setSelectedGrade] = useState("A");

  const [editingGradeId, setEditingGradeId] = useState(null);
  const [editingLetterGrade, setEditingLetterGrade] =
    useState("A");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      setError("");
      setSuccess("");

      if (isStudent) {
        const [enrollmentData, transcriptData] =
          await Promise.all([
            getMyEnrollments(),
            getMyTranscript()
          ]);

        setStudentEnrollments(
          normalizeArray(enrollmentData)
        );

        setTranscript(transcriptData);

        return;
      }

      if (canViewAllGrades) {
        const [gradeData, enrollmentData, assignmentData, studentData] =
          await Promise.all([
            getGrades(),
            getEnrollments(),
            isFaculty
              ? getMyFacultyAssignments()
              : Promise.resolve(null),
            isFaculty
              ? getStudents()
              : Promise.resolve(null)
          ]);

        setGrades(deduplicateGradeRecords(
          normalizeArray(gradeData),
          showLatestCourseGrades,
          showLatestCourseTermGrades
        ));
        setEnrollments(normalizeArray(enrollmentData));
        setAssignedCourses(normalizeArray(assignmentData));
        setDepartmentStudents(normalizeArray(studentData));
      }
    } catch (err) {
      setError(
        err.message ||
          "Failed to load grade information."
      );
    } finally {
      setLoading(false);
    }
  }

  async function toggleGradeEntry() {
    const opening = !showEntryForm;
    setShowEntryForm(opening);

    if (opening) {
      setSelectedEnrollmentId("");
      setSelectedCourseId("");
      await loadData();
    }
  }

  function normalizeArray(data) {
    if (Array.isArray(data)) {
      return data;
    }

    if (Array.isArray(data?.grades)) {
      return data.grades;
    }

    if (Array.isArray(data?.enrollments)) {
      return data.enrollments;
    }

    if (Array.isArray(data?.students)) {
      return data.students;
    }

    if (Array.isArray(data?.courses)) {
      return data.courses;
    }

    return [];
  }

  function deduplicateGradeRecords(records, latestPerStudentCourse = false, latestPerStudentCourseTerm = false) {
    const latestByEnrollment = new Map();
    records.forEach((record) => {
      const enrollmentId = getEnrollmentId(record);
      if (!enrollmentId) {
        latestByEnrollment.set(`grade-${record.id}`, record);
        return;
      }
      const key = String(enrollmentId);
      const current = latestByEnrollment.get(key);
      const recordTime = new Date(record.createdAt || 0).getTime();
      const currentTime = new Date(current?.createdAt || 0).getTime();
      if (!current || recordTime > currentTime || (recordTime === currentTime && Number(record.id) > Number(current.id))) {
        latestByEnrollment.set(key, record);
      }
    });
    const latestByOffering = new Map();
    Array.from(latestByEnrollment.values()).forEach((record) => {
      const enrollment = record?.enrollment || {};
      const studentId = enrollment.studentId || enrollment.student?.id || record.studentId;
      const courseId = enrollment.courseId || enrollment.course?.id || record.courseId;
      const section = enrollment.courseSection || record.courseSection || {};
      const termId = section.academicTermId || section.academicTerm?.id;
      const offeringId = section.id
        ? `section-${section.id}`
        : termId
          ? `term-${termId}`
          : null;

      // If offering metadata is absent, retain the enrollment-level result;
      // don't collapse potentially valid repeat attempts without evidence.
      const key = studentId && courseId && offeringId
        ? `${studentId}-${courseId}-${offeringId}`
        : `grade-${record.id}`;
      const current = latestByOffering.get(key);
      const recordTime = new Date(record.createdAt || 0).getTime();
      const currentTime = new Date(current?.createdAt || 0).getTime();

      if (!current || recordTime > currentTime || (recordTime === currentTime && Number(record.id) > Number(current.id))) {
        latestByOffering.set(key, record);
      }
    });

    const offeringRecords = Array.from(latestByOffering.values());
    if (!latestPerStudentCourse && !latestPerStudentCourseTerm) return offeringRecords;

    const latestByStudentCourse = new Map();
    offeringRecords.forEach((record) => {
      const enrollment = record?.enrollment || {};
      const student = enrollment.student || record.student || {};
      const course = enrollment.course || record.course || {};
      const studentKey = student.id || student.studentId || enrollment.studentId || record.studentId;
      const courseKey = course.id || course.courseCode || enrollment.courseId || record.courseId;
      const section = enrollment.courseSection || record.courseSection || {};
      const term = section.academicTerm || {};
      const termYear = term.academicYear ?? section.academicYear ??
        enrollment.academicYear ?? enrollment.year ?? course.academicYear ?? record.academicYear;
      const termSemester = term.semester ?? section.semester ??
        enrollment.semester ?? course.semester ?? record.semester;
      const termKey = section.academicTermId || term.id ||
        (termYear !== undefined && termYear !== null && termSemester
          ? `${termYear}-${termSemester}`
          : null);
      const key = studentKey && courseKey && latestPerStudentCourse
        ? `${studentKey}-${courseKey}`
        : studentKey && courseKey && latestPerStudentCourseTerm && termKey
          ? `${studentKey}-${courseKey}-${termKey}`
        : `grade-${record.id}`;
      const current = latestByStudentCourse.get(key);
      const recordTime = new Date(record.updatedAt || record.createdAt || 0).getTime();
      const currentTime = new Date(current?.updatedAt || current?.createdAt || 0).getTime();

      if (!current || recordTime > currentTime || (recordTime === currentTime && Number(record.id) > Number(current.id))) {
        latestByStudentCourse.set(key, record);
      }
    });

    return Array.from(latestByStudentCourse.values());
  }

  function getGradeLetter(grade) {
    return (
      grade?.letterGrade ||
      grade?.grade ||
      grade?.grade?.letterGrade ||
      "—"
    );
  }

  function getGradePoints(grade) {
    const value =
      grade?.gradePoints ??
      grade?.grade?.gradePoints;

    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      return null;
    }

    return Number(value);
  }

  function getStudent(grade) {
    return (
      grade?.enrollment?.student ||
      grade?.student ||
      null
    );
  }

  function getCourse(grade) {
    return (
      grade?.enrollment?.course ||
      grade?.course ||
      null
    );
  }

  function getCourseCode(grade) {
    const course = getCourse(grade);

    return (
      course?.courseCode ||
      grade?.courseCode ||
      "—"
    );
  }

  function getCourseName(grade) {
    const course = getCourse(grade);

    return (
      course?.courseName ||
      grade?.courseName ||
      "Unknown Course"
    );
  }

  function getPersonName(person, fallback = "—") {
    if (!person) return fallback;
    return `${person.firstName || ""} ${person.lastName || ""}`.trim() || person.email || fallback;
  }

  function getDepartmentName(grade) {
    const course = getCourse(grade);
    const studentDepartment = grade?.enrollment?.student?.program?.department;
    return course?.department?.name || course?.department?.code || course?.department ||
      studentDepartment?.name || studentDepartment?.code || "—";
  }

  function getCreditHours(grade) {
    const course = getCourse(grade);

    return Number(
      course?.creditHours ||
      course?.credits ||
      grade?.creditHours ||
      0
    );
  }

  function getGradeOffering(grade) {
    const enrollment = grade?.enrollment || {};
    const section = enrollment.courseSection || grade?.courseSection || {};
    const term = section.academicTerm || {};
    const course = getCourse(grade) || {};
    const academicYear =
      term.academicYear ?? section.academicYear ?? course.academicYear;
    const semester =
      term.semester ?? section.semester ?? course.semester;
    const period = [
      academicYear,
      semester ? `Semester ${semester}` : null
    ].filter(Boolean).join(" · ");
    const sectionLabel = section.sectionCode
      ? `Section ${section.sectionCode}`
      : null;

    return [period || "Academic term not recorded", sectionLabel]
      .filter(Boolean)
      .join(" · ");
  }

  function getGradeTermKey(grade) {
    const enrollment = grade?.enrollment || {};
    const section = enrollment.courseSection || grade?.courseSection || {};
    const term = section.academicTerm || {};
    const course = getCourse(grade) || {};
    const year = term.academicYear ?? section.academicYear ??
      enrollment.academicYear ?? enrollment.year ?? course.academicYear ?? grade?.academicYear;
    const semester = term.semester ?? section.semester ??
      enrollment.semester ?? course.semester ?? grade?.semester;

    return year !== undefined && year !== null && semester
      ? `${year}-${semester}`.toLowerCase()
      : "";
  }

  function getStudentName(grade) {
    const student = getStudent(grade);

    if (!student) {
      return "Unknown Student";
    }

    return `${student.firstName || ""} ${
      student.lastName || ""
    }`.trim();
  }

  function getStudentId(grade) {
    const student = getStudent(grade);

    return student?.studentId || "—";
  }

  function getEnrollmentId(grade) {
    return (
      grade?.enrollmentId ||
      grade?.enrollment?.id ||
      null
    );
  }

  const facultyGrades = useMemo(() => {
    // The grades endpoint already restricts faculty to their own grades.
    // Faculty assignments live on CourseSection, not necessarily Course.
    return grades;
  }, [grades]);

  const availableEnrollments = useMemo(() => {
    // The enrollments endpoint scopes faculty to courses/sections assigned
    // by the department head. Course.facultyId is not always populated.
    const result = enrollments;

    const gradedEnrollmentIds =
      new Set(
        facultyGrades
          .map((grade) =>
            getEnrollmentId(grade)
          )
          .filter(Boolean)
          .map((id) => Number(id))
      );

    return result.filter((enrollment) => {
      return !gradedEnrollmentIds.has(
        Number(enrollment.id)
      );
    });
  }, [
    enrollments,
    facultyGrades
  ]);

  const selectedCourse = assignedCourses.find(
    (course) => String(course.id) === String(selectedCourseId)
  ) || null;

  const selectedCourseEnrollments = useMemo(() => {
    if (!selectedCourseId) {
      return [];
    }

    return availableEnrollments.filter((enrollment) =>
      enrollmentMatchesCourseAssignment(enrollment, selectedCourse)
    );
  }, [availableEnrollments, selectedCourse]);

  const selectedCourseRoster = useMemo(() => {
    if (!selectedCourseId || !selectedCourse) {
      return [];
    }
    const courseEnrollments = enrollments.filter((enrollment) =>
      enrollmentMatchesCourseAssignment(enrollment, selectedCourse)
    );
    return departmentStudents.map((student) => ({
      student,
      enrollment: courseEnrollments.find(
        (enrollment) =>
          Number(enrollment.studentId || enrollment.student?.id) === Number(student.id)
      ) || null
    }));
  }, [departmentStudents, enrollments, selectedCourse, selectedCourseId]);

  const rosterPagination = usePagination(selectedCourseRoster, selectedCourseId);

  const selectedEnrollment = selectedCourseEnrollments.find(
    (enrollment) => String(enrollment.id) === String(selectedEnrollmentId)
  ) || null;

  const displayedGrades = useMemo(() => {
    let result = facultyGrades;

    if (search.trim()) {
      const searchText =
        search.trim().toLowerCase();

      result = result.filter((grade) => {
        const studentName =
          getStudentName(grade).toLowerCase();

        const studentId =
          getStudentId(grade).toLowerCase();

        const courseCode =
          getCourseCode(grade).toLowerCase();

        const courseName =
          getCourseName(grade).toLowerCase();

        return (
          studentName.includes(searchText) ||
          studentId.includes(searchText) ||
          courseCode.includes(searchText) ||
          courseName.includes(searchText)
        );
      });
    }

    if (courseFilter) {
      result = result.filter(
        (grade) =>
          getCourseCode(grade) ===
          courseFilter
      );
    }

    if (showLatestCourseTermGrades) {
      const latestByVisibleAttempt = new Map();
      result.forEach((grade) => {
        const studentId = getStudentId(grade);
        const student = getStudent(grade);
        const studentKey = studentId !== "—"
          ? studentId.trim().toLowerCase()
          : String(student?.id || getEnrollmentId(grade) || "unknown");
        const courseKey = getCourseCode(grade).trim().toLowerCase();
        // Faculty Grade Records should never show multiple rows for one
        // visible student/course pair. Enrollment and term joins may differ
        // even when the table displays the same course attempt.
        const key = `${studentKey}|${courseKey}`;
        const current = latestByVisibleAttempt.get(key);
        const gradeTime = new Date(grade.updatedAt || grade.createdAt || 0).getTime();
        const currentTime = new Date(current?.updatedAt || current?.createdAt || 0).getTime();

        if (!current || gradeTime > currentTime || (gradeTime === currentTime && Number(grade.id) > Number(current.id))) {
          latestByVisibleAttempt.set(key, grade);
        }
      });
      result = Array.from(latestByVisibleAttempt.values());
    }

    if (gradeFilter) {
      result = result.filter(
        (grade) =>
          getGradeLetter(grade) ===
          gradeFilter
      );
    }

    return result;
  }, [
    facultyGrades,
    search,
    courseFilter,
    gradeFilter,
    showLatestCourseTermGrades
  ]);

  const gradesPagination = usePagination(
    displayedGrades,
    [search, courseFilter, gradeFilter].join("|")
  );

  const courseOptions = useMemo(() => {
    return [
      ...new Set(
        facultyGrades
          .map((grade) =>
            getCourseCode(grade)
          )
          .filter(
            (courseCode) =>
              courseCode !== "—"
          )
      )
    ].sort();
  }, [facultyGrades]);

  const statistics = useMemo(() => {
    const total = displayedGrades.length;

    const passed = displayedGrades.filter(
      (grade) => {
        const points =
          getGradePoints(grade);

        return (
          points !== null &&
          points >= 2.0
        );
      }
    ).length;

    const failed = displayedGrades.filter(
      (grade) => {
        const points = getGradePoints(grade);
        return points !== null && points < 2.0;
      }
    ).length;

    let totalQualityPoints = 0;
    let totalCredits = 0;

    displayedGrades.forEach((grade) => {
      const points =
        getGradePoints(grade);

      const credits =
        getCreditHours(grade);

      if (
        points !== null &&
        credits > 0
      ) {
        totalQualityPoints +=
          points * credits;

        totalCredits += credits;
      }
    });

    const gpa =
      totalCredits > 0
        ? totalQualityPoints /
          totalCredits
        : 0;

    return {
      total,
      passed,
      failed,
      gpa
    };
  }, [displayedGrades]);

  async function handleCreateGrade(event) {
    event.preventDefault();

    if (!selectedEnrollmentId) {
      setError(
        "Please select a student enrollment."
      );
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await createGrade({
        enrollmentId:
          Number(selectedEnrollmentId),
        letterGrade: selectedGrade
      });

      setSelectedEnrollmentId("");
      setSelectedGrade("A");

      await loadData();
      setSuccess("Grade entered successfully.");
    } catch (err) {
      setError(
        err.message ||
          "Failed to enter grade."
      );
    } finally {
      setSaving(false);
    }
  }

  function startEdit(grade) {
    setEditingGradeId(grade.id);
    setEditingLetterGrade(
      getGradeLetter(grade) === "—"
        ? "A"
        : getGradeLetter(grade)
    );

    setError("");
    setSuccess("");
  }

  function cancelEdit() {
    setEditingGradeId(null);
    setEditingLetterGrade("A");
  }

  async function handleUpdateGrade(gradeId) {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await updateGrade(
        gradeId,
        {
          letterGrade:
            editingLetterGrade
        }
      );

      setSuccess(
        "Grade updated successfully."
      );

      cancelEdit();

      await loadData();
    } catch (err) {
      setError(
        err.message ||
          "Failed to update grade."
      );
    } finally {
      setSaving(false);
    }
  }

  function renderStudentGrades() {
    const ownEnrollments = getStudentEnrollmentsWithAcademicYears(studentEnrollments || []);

    if (ownEnrollments.length === 0) {
      return (
        <div style={styles.emptyState}>
          You do not have any course registrations yet.
        </div>
      );
    }

    return (
      <div style={styles.tableWrapper}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>
                Course Code
              </th>
              <th style={styles.th}>
                Course Name
              </th>
              <th style={styles.th}>
                Credits
              </th>
              <th style={styles.th}>
                Semester
              </th>
              <th style={styles.th}>
                Academic Year
              </th>
              <th style={styles.th}>
                Grade
              </th>
              <th style={styles.th}>
                Grade Point
              </th>
              <th style={styles.th}>
                Status
              </th>
            </tr>
          </thead>

          <tbody>
            {ownEnrollments.map(
              (enrollment, index) => {
                const course =
                  enrollment?.course ||
                  {};

                const grade =
                  enrollment?.grade ||
                  null;
                const academicTerm = getEnrollmentAcademicTerm(enrollment);
                const isApprovedGrade = grade?.gradeStatus === "APPROVED";

                const letterGrade =
                  isApprovedGrade
                    ? grade.letterGrade || "—"
                    : "Pending";

                const points =
                  isApprovedGrade
                    ? grade.gradePoints
                    : null;

                return (
                  <tr
                    key={
                      enrollment.id ||
                      index
                    }
                  >
                    <td style={styles.td}>
                      <strong>
                        {course.courseCode ||
                          "—"}
                      </strong>
                    </td>

                    <td style={styles.td}>
                      {course.courseName ||
                        "Unknown Course"}
                    </td>

                    <td style={styles.td}>
                      {course.creditHours ??
                        "—"}
                    </td>

                    <td style={styles.td}>
                      {academicTerm.semester ||
                        "—"}
                    </td>

                    <td style={styles.td}>
                      {academicTerm.academicYear ||
                        "—"}
                    </td>

                    <td style={styles.td}>
                      <GradeBadge
                        grade={letterGrade}
                      />
                    </td>

                    <td style={styles.td}>
                      {points !== undefined &&
                      points !== null
                        ? Number(
                            points
                          ).toFixed(2)
                        : "—"}
                    </td>

                    <td style={styles.td}>
                      <StatusBadge
                        status={
                          enrollment.status
                        }
                      />
                    </td>
                  </tr>
                );
              }
            )}
          </tbody>
        </table>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          Loading grade information...
        </div>
      </div>
    );
  }

  if (isStudent) {
    const uniqueStudentEnrollments = getStudentEnrollmentsWithAcademicYears(studentEnrollments);
    const cumulativeGPA =
      Number(
        transcript?.summary
          ?.cumulativeGPA ?? 0
      ).toFixed(2);

    const totalCourses = uniqueStudentEnrollments.length;

    return (
      <div style={styles.page}>
        <div style={styles.headerRow}>
          <div>
            <h1 style={styles.title}>
              My Grades
            </h1>

            <p style={styles.subtitle}>
              View your registered courses,
              approved grades, grade points, and GPA.
            </p>
          </div>
        </div>

        {error && (
          <div style={styles.errorBox}>
            {error}
          </div>
        )}

        <div style={styles.statsGrid}>
          <StatCard
            label="Total Courses"
            value={totalCourses}
          />

          <StatCard
            label="Graded Courses"
            value={
              uniqueStudentEnrollments.filter(
                (item) =>
                item?.grade?.letterGrade
                && item?.grade?.gradeStatus === "APPROVED"
              ).length
            }
          />

          <StatCard
            label="Cumulative GPA"
            value={cumulativeGPA}
            highlight
          />

          <StatCard
            label="Registered Credits"
            value={uniqueStudentEnrollments.reduce(
              (total, enrollment) =>
                total +
                Number(
                  enrollment?.course
                    ?.creditHours || 0
                ),
              0
            )}
          />
        </div>

        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Academic Grades
              </h2>

              <p style={styles.sectionSubtitle}>
                {currentUser?.firstName || ""}{" "}
                {currentUser?.lastName || ""}
              </p>
            </div>
          </div>

          {renderStudentGrades()}
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>
            Grades
          </h1>

          <p style={styles.subtitle}>
            Manage student grades, grade points,
            and academic performance.
          </p>
        </div>

        {isFaculty && (
          <button
            style={styles.primaryButton}
            onClick={toggleGradeEntry}
          >
            {showEntryForm
              ? "Close Grade Entry"
              : "Enter Grade"}
          </button>
        )}
      </div>

      {error && (
        <div style={styles.errorBox}>
          {error}
        </div>
      )}

      {success && (
        <div style={styles.successBox}>
          {success}
        </div>
      )}

      {showEntryForm && isFaculty && (
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Assigned Courses</h2>
          <p style={styles.sectionSubtitle}>
            Choose a course assigned to you by your Department Head.
          </p>

          {assignedCourses.length === 0 ? (
            <div style={styles.helperText}>
              No courses are currently assigned to your faculty account.
              Ask your Department Head to assign a course section, then reopen
              Grade Entry.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
                gap: "12px",
                margin: "18px 0 24px",
              }}
            >
              {assignedCourses.map((course) => {
                const isSelected =
                  String(course.id) === String(selectedCourseId);
                const studentCount = availableEnrollments.filter(
                  (enrollment) => enrollmentMatchesCourseAssignment(enrollment, course)
                ).length;

                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => {
                      setSelectedCourseId(String(course.id));
                      setSelectedEnrollmentId("");
                    }}
                    style={{
                      ...styles.courseChoice,
                      ...(isSelected ? styles.courseChoiceSelected : {}),
                    }}
                  >
                    <strong>{course.courseCode}</strong>
                    <span>{course.courseName}</span>
                    <small>
                      {course.sections?.length
                        ? `Section${course.sections.length > 1 ? "s" : ""}: ${course.sections.map((section) => section.sectionCode).join(", ")}`
                        : "Course-level assignment"}
                    </small>
                    <small>{studentCount} ungraded students</small>
                  </button>
                );
              })}
            </div>
          )}

          {selectedCourse && (
            <div>
              <h3 style={styles.sectionTitle}>
                Students in {selectedCourse.courseCode}
              </h3>
              <p style={styles.sectionSubtitle}>
                All students in your department appear here, including those not enrolled in this course.
              </p>

              {selectedCourseRoster.length === 0 ? (
                <div style={styles.helperText}>
                  No students are available in your department.
                </div>
              ) : (
                <>
<div style={styles.tableWrapper}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Student ID</th>
                        <th style={styles.th}>Student</th>
                        <th style={styles.th}>Section</th>
                        <th style={styles.th}>Course Status</th>
                        <th style={styles.th}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rosterPagination.visibleItems.map(({ student, enrollment }) => {
                        const isGraded = enrollment && facultyGrades.some(
                          (grade) => Number(getEnrollmentId(grade)) === Number(enrollment.id)
                        );
                        const canEnterGrade = Boolean(enrollment) && !isGraded;
                        return (
                        <tr key={student.id}>
                          <td style={styles.td}>
                            {student.studentId || "—"}
                          </td>
                          <td style={styles.td}>
                            {`${student.firstName || ""} ${student.lastName || ""}`.trim() || "Unknown Student"}
                          </td>
                          <td style={styles.td}>
                            {enrollment?.courseSection?.sectionCode || "—"}
                          </td>
                          <td style={styles.td}>
                            {!enrollment ? "Not enrolled" : isGraded ? "Already graded" : "Enrolled"}
                          </td>
                          <td style={styles.td}>
                            <button
                              type="button"
                              style={{ ...styles.secondaryButton, ...(canEnterGrade ? {} : { opacity: 0.6, cursor: "not-allowed" }) }}
                              disabled={!canEnterGrade}
                              onClick={() => navigate(`/faculty/grades?enrollmentId=${encodeURIComponent(enrollment.id)}`)}
                            >
                              {!enrollment
                                ? "Enrollment required"
                                : isGraded
                                  ? "Grade already entered"
                                  : "Grade student"}
                            </button>
                          </td>
                        </tr>
                      );})}
                    </tbody>
                  </table>
                </div>
                <Pagination {...rosterPagination} />
                </>
              )}

              <p style={styles.helperText}>
                Students without an enrollment are shown for reference, but the system requires an enrollment before a grade can be saved.
              </p>

            </div>
)}
        </div>
      )}

      <div style={styles.statsGrid}>
        <StatCard
          label="Grades Entered"
          value={statistics.total}
        />

        <StatCard
          label="Passed"
          value={statistics.passed}
        />

        <StatCard
          label="Below Passing"
          value={statistics.failed}
        />

        <StatCard
          label="Grade GPA"
          value={statistics.gpa.toFixed(2)}
          highlight
        />
      </div>

      <div style={styles.card}>
        <div style={styles.filterRow}>
          <input
            type="text"
            placeholder="Search student, ID, course code..."
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value
              )
            }
            style={styles.searchInput}
          />

          <select
            value={courseFilter}
            onChange={(event) =>
              setCourseFilter(
                event.target.value
              )
            }
            style={styles.filterSelect}
          >
            <option value="">
              All Courses
            </option>

            {courseOptions.map(
              (courseCode) => (
                <option
                  key={courseCode}
                  value={courseCode}
                >
                  {courseCode}
                </option>
              )
            )}
          </select>

          <select
            value={gradeFilter}
            onChange={(event) =>
              setGradeFilter(
                event.target.value
              )
            }
            style={styles.filterSelect}
          >
            <option value="">
              All Grades
            </option>

            {GRADE_OPTIONS.map(
              (grade) => (
                <option
                  key={grade}
                  value={grade}
                >
                  {grade}
                </option>
              )
            )}
          </select>

          <button
            type="button"
            style={styles.secondaryButton}
            onClick={() => {
              setSearch("");
              setCourseFilter("");
              setGradeFilter("");
            }}
          >
            Clear Filters
          </button>
        </div>

        <div style={styles.cardHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Grade Records
            </h2>

            <p style={styles.sectionSubtitle}>
              Showing{" "}
              {displayedGrades.length} of{" "}
              {facultyGrades.length} grade records.
              {" "}{showLatestCourseGrades
                ? "Showing only the latest approved grade per student and course."
                : showLatestCourseTermGrades
                  ? "Showing one latest grade per student, course, and term; retakes in other terms remain separate."
                  : "Repeated courses are shown as separate enrollment attempts; term and section identify each one."}
            </p>
          </div>
        </div>

        {displayedGrades.length === 0 ? (
          <div style={styles.emptyState}>
            No grade records match the current filters.
          </div>
        ) : (
          <>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    Student ID
                  </th>

                  <th style={styles.th}>
                    Student Name
                  </th>

                  <th style={styles.th}>
                    Course
                  </th>

                  <th style={styles.th}>
                    Department
                  </th>

                  <th style={styles.th}>
                    Entered By
                  </th>

                  <th style={styles.th}>
                    Approved By
                  </th>

                  <th style={styles.th}>
                    Term / Section
                  </th>

                  <th style={styles.th}>
                    Credits
                  </th>

                  <th style={styles.th}>
                    Grade
                  </th>

                  <th style={styles.th}>
                    Grade Point
                  </th>

                  {canChangeGrades && (
                    <th style={styles.th}>
                      Action
                    </th>
                  )}
                </tr>
              </thead>

              <tbody>
                {gradesPagination.visibleItems.map(
                  (grade, index) => {
                    const letterGrade =
                      getGradeLetter(
                        grade
                      );

                    const points =
                      getGradePoints(
                        grade
                      );

                    const isEditing =
                      Number(
                        editingGradeId
                      ) ===
                      Number(grade.id);

                    return (
                      <tr
                        key={
                          grade.id ||
                          index
                        }
                      >
                        <td style={styles.td}>
                          <strong>
                            {getStudentId(
                              grade
                            )}
                          </strong>
                        </td>

                        <td style={styles.td}>
                          {getStudentName(
                            grade
                          )}
                        </td>

                        <td style={styles.td}>
                          <strong>
                            {getCourseCode(
                              grade
                            )}
                          </strong>

                          <div
                            style={
                              styles.courseName
                            }
                          >
                            {getCourseName(
                              grade
                            )}
                          </div>
                        </td>

                        <td style={styles.td}>
                          {getDepartmentName(grade)}
                        </td>

                        <td style={styles.td}>
                          {getPersonName(grade?.faculty)}
                        </td>

                        <td style={styles.td}>
                          {getPersonName(grade?.reviewer, "Pending review")}
                        </td>

                        <td style={styles.td}>
                          {getGradeOffering(grade)}
                        </td>

                        <td style={styles.td}>
                          {getCreditHours(
                            grade
                          )}
                        </td>

                        <td style={styles.td}>
                          {isEditing ? (
                            <select
                              value={
                                editingLetterGrade
                              }
                              onChange={(
                                event
                              ) =>
                                setEditingLetterGrade(
                                  event.target
                                    .value
                                )
                              }
                              style={
                                styles.smallSelect
                              }
                            >
                              {GRADE_OPTIONS.map(
                                (
                                  option
                                ) => (
                                  <option
                                    key={
                                      option
                                    }
                                    value={
                                      option
                                    }
                                  >
                                    {
                                      option
                                    }
                                  </option>
                                )
                              )}
                            </select>
                          ) : (
                            <GradeBadge
                              grade={
                                letterGrade
                              }
                            />
                          )}
                        </td>

                        <td style={styles.td}>
                          {isEditing
                            ? GRADE_POINTS[
                                editingLetterGrade
                              ].toFixed(2)
                            : points !==
                              null
                            ? points.toFixed(
                                2
                              )
                            : "—"}
                        </td>

                        {canChangeGrades && (
                          <td
                            style={
                              styles.td
                            }
                          >
                            {isEditing ? (
                              <div
                                style={
                                  styles.actionGroup
                                }
                              >
                                <button
                                  type="button"
                                  style={
                                    styles.saveButton
                                  }
                                  onClick={() =>
                                    handleUpdateGrade(
                                      grade.id
                                    )
                                  }
                                  disabled={
                                    saving
                                  }
                                >
                                  Save
                                </button>

                                <button
                                  type="button"
                                  style={
                                    styles.cancelButton
                                  }
                                  onClick={
                                    cancelEdit
                                  }
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                style={
                                  styles.editButton
                                }
                                onClick={() =>
                                  startEdit(
                                    grade
                                  )
                                }
                              >
                                Change Grade
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
          <Pagination {...gradesPagination} />
          </>
        )}
      </div>

      <div style={styles.card}>
        <h2 style={styles.sectionTitle}>
          Grading Scale
        </h2>

        <div style={styles.gradeScale}>
          {GRADE_OPTIONS.map(
            (grade) => (
              <div
                key={grade}
                style={styles.scaleItem}
              >
                <GradeBadge
                  grade={grade}
                />

                <span>
                  {GRADE_POINTS[
                    grade
                  ].toFixed(2)}
                </span>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   SMALL COMPONENTS
========================================================= */

function StatCard({
  label,
  value,
  highlight = false
}) {
  return (
    <div style={styles.statCard}>
      <span style={styles.statLabel}>
        {label}
      </span>

      <strong
        style={
          highlight
            ? styles.gpaValue
            : styles.statValue
        }
      >
        {value}
      </strong>
    </div>
  );
}

function GradeBadge({ grade }) {
  if (!grade || grade === "—" || grade === "Pending") {
    return (
      <span style={styles.neutralBadge}>
        {grade === "Pending" ? "Pending" : "—"}
      </span>
    );
  }

  const isFail = grade === "F";

  return (
    <span
      style={
        isFail
          ? styles.failBadge
          : styles.gradeBadge
      }
    >
      {grade}
    </span>
  );
}

function StatusBadge({ status }) {
  const normalized =
    String(
      status || "UNKNOWN"
    ).toUpperCase();

  const isCompleted =
    normalized === "COMPLETED";

  const isDropped =
    normalized === "DROPPED";

  return (
    <span
      style={
        isCompleted
          ? styles.completedBadge
          : isDropped
          ? styles.droppedBadge
          : styles.enrolledBadge
      }
    >
      {normalized}
    </span>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = {
  page: {
    padding: "28px",
    maxWidth: "1450px",
    margin: "0 auto"
  },

  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap"
  },

  title: {
    margin: 0,
    fontSize: "30px",
    color: "#111827"
  },

  subtitle: {
    marginTop: "8px",
    marginBottom: 0,
    color: "#6b7280",
    fontSize: "15px"
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow:
      "0 2px 8px rgba(0, 0, 0, 0.04)"
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    marginBottom: "18px"
  },

  sectionTitle: {
    margin: 0,
    fontSize: "20px",
    color: "#111827"
  },

  sectionSubtitle: {
    margin: "6px 0 0",
    color: "#6b7280",
    fontSize: "13px"
  },

  primaryButton: {
    background: "#2563eb",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    padding: "12px 18px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer"
  },

  secondaryButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    padding: "11px 16px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer"
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "16px",
    marginBottom: "20px"
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "20px",
    minHeight: "100px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between"
  },

  statLabel: {
    color: "#6b7280",
    fontSize: "13px",
    fontWeight: "600"
  },

  statValue: {
    color: "#111827",
    fontSize: "28px"
  },

  gpaValue: {
    color: "#16a34a",
    fontSize: "28px"
  },

  errorBox: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "12px 14px",
    borderRadius: "8px",
    marginBottom: "18px"
  },

  successBox: {
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#15803d",
    padding: "12px 14px",
    borderRadius: "8px",
    marginBottom: "18px"
  },

  form: {
    display: "grid",
    gridTemplateColumns:
      "minmax(280px, 2fr) minmax(180px, 1fr)",
    gap: "18px",
    alignItems: "end"
  },

  formGroup: {
    display: "flex",
    flexDirection: "column"
  },

  label: {
    marginBottom: "7px",
    color: "#374151",
    fontSize: "13px",
    fontWeight: "600"
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    fontSize: "14px"
  },

  helperText: {
    marginTop: "7px",
    color: "#6b7280",
    fontSize: "12px"
  },

  courseChoice: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "7px",
    padding: "16px",
    border: "1px solid #d1d5db",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#1f2937",
    textAlign: "left",
    cursor: "pointer"
  },

  courseChoiceSelected: {
    border: "2px solid #2563eb",
    background: "#eff6ff"
  },

  selectedStudent: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    padding: "12px",
    border: "1px solid #dbeafe",
    borderRadius: "8px",
    background: "#eff6ff",
    color: "#1e3a8a"
  },

  formActions: {
    gridColumn: "1 / -1",
    display: "flex",
    gap: "10px",
    marginTop: "4px"
  },

  filterRow: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    flexWrap: "wrap"
  },

  searchInput: {
    flex: "1 1 280px",
    minWidth: "240px",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px"
  },

  filterSelect: {
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    fontSize: "14px",
    minWidth: "150px"
  },

  smallSelect: {
    padding: "7px 9px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    background: "#ffffff",
    fontSize: "13px"
  },

  tableWrapper: {
    overflowX: "auto"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "900px"
  },

  th: {
    textAlign: "left",
    padding: "13px",
    background: "#f3f4f6",
    borderBottom:
      "1px solid #e5e7eb",
    color: "#374151",
    fontSize: "13px",
    whiteSpace: "nowrap"
  },

  td: {
    padding: "13px",
    borderBottom:
      "1px solid #f3f4f6",
    color: "#374151",
    fontSize: "14px",
    verticalAlign: "middle"
  },

  courseName: {
    marginTop: "4px",
    color: "#6b7280",
    fontSize: "12px"
  },

  gradeBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#ecfdf5",
    color: "#047857",
    fontWeight: "700",
    fontSize: "12px"
  },

  failBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#fef2f2",
    color: "#b91c1c",
    fontWeight: "700",
    fontSize: "12px"
  },

  neutralBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#f3f4f6",
    color: "#6b7280",
    fontWeight: "700",
    fontSize: "12px"
  },

  enrolledBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontWeight: "600",
    fontSize: "11px"
  },

  completedBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#ecfdf5",
    color: "#047857",
    fontWeight: "600",
    fontSize: "11px"
  },

  droppedBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#fef2f2",
    color: "#b91c1c",
    fontWeight: "600",
    fontSize: "11px"
  },

  actionGroup: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap"
  },

  editButton: {
    padding: "7px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    background: "#ffffff",
    color: "#374151",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600"
  },

  saveButton: {
    padding: "7px 10px",
    border: "none",
    borderRadius: "7px",
    background: "#16a34a",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600"
  },

  cancelButton: {
    padding: "7px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    background: "#ffffff",
    color: "#6b7280",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "600"
  },

  gradeScale: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(100px, 1fr))",
    gap: "10px"
  },

  scaleItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    padding: "10px 12px",
    background: "#f9fafb",
    borderRadius: "8px",
    border: "1px solid #e5e7eb"
  },

  emptyState: {
    padding: "35px",
    textAlign: "center",
    color: "#6b7280",
    background: "#f9fafb",
    borderRadius: "8px"
  },

  loadingCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "35px",
    textAlign: "center",
    color: "#6b7280"
  }
};

export default Grades;
