
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  getEnrollments,
  getGrades,
  createGrade,
  updateGrade,
  getCourseAssessmentMethod,
  saveCourseAssessmentMethod,
  submitCourseGrades,
} from "../services/api";


const GRADE_OPTIONS = [
  { letter: "A+", points: 4.0 },
  { letter: "A", points: 4.0 },
  { letter: "A-", points: 3.75 },
  { letter: "B+", points: 3.5 },
  { letter: "B", points: 3.0 },
  { letter: "B-", points: 2.75 },
  { letter: "C+", points: 2.5 },
  { letter: "C", points: 2.0 },
  { letter: "C-", points: 1.75 },
  { letter: "D", points: 1.0 },
  { letter: "F", points: 0.0 },
];

function getCalculatedLetter(score) {
  if (score >= 90) return "A+";
  if (score >= 85) return "A";
  if (score >= 80) return "A-";
  if (score >= 75) return "B+";
  if (score >= 70) return "B";
  if (score >= 65) return "B-";
  if (score >= 60) return "C+";
  if (score >= 50) return "C";
  if (score >= 45) return "C-";
  if (score >= 40) return "D";
  return "F";
}


const EMPTY_FORM = {
  enrollmentId: "",
  midExam: "",
  quiz: "",
  finalExam: "",
  labExam: "",
  assignment: "",
  midExamWeight: "",
  quizWeight: "",
  finalExamWeight: "",
  labExamWeight: "",
  assignmentWeight: "",
  totalScore: "",
  letterGrade: "",
};

function getStudentIdentity(student, enrollment) {
  const studentNumber = String(student?.studentId || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (studentNumber) return `student-number:${studentNumber}`;
  const email = String(student?.email || "").trim().toLowerCase();
  if (email) return `email:${email}`;
  const userId = student?.userId || student?.user?.id;
  if (userId) return `user:${userId}`;
  return `record:${student?.id || enrollment?.studentId || "unknown"}`;
}

function FacultyGradeEntry() {
  const [searchParams] = useSearchParams();
  const requestedEnrollmentId = searchParams.get("enrollmentId");
  const [enrollments, setEnrollments] = useState([]);
  const [grades, setGrades] = useState([]);
  const [assessmentMethods, setAssessmentMethods] = useState({});
  const [methodsLoaded, setMethodsLoaded] = useState(false);
  const [showMethodModal, setShowMethodModal] = useState(false);
  const [methodCourse, setMethodCourse] = useState(null);
  const [methodForm, setMethodForm] = useState({});
  const [pendingEnrollment, setPendingEnrollment] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submittingCourse, setSubmittingCourse] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [selectedEnrollment, setSelectedEnrollment] =
    useState(null);

  const [editingGrade, setEditingGrade] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);


  /*
  |--------------------------------------------------------------------------
  | LOAD DATA
  |--------------------------------------------------------------------------
  */

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [enrollmentResponse, gradeResponse] =
        await Promise.all([
          getEnrollments(),
          getGrades(),
        ]);

      const loadedEnrollments = enrollmentResponse?.enrollments || [];
      setEnrollments(loadedEnrollments);

      setGrades(
        gradeResponse?.grades || []
      );

      const courseIds = [...new Set(loadedEnrollments.map((item) => Number(item.course?.id)).filter(Boolean))];
      const methodResponses = await Promise.allSettled(
        courseIds.map((courseId) => getCourseAssessmentMethod(courseId))
      );
      const methods = {};
      methodResponses.forEach((response, index) => {
        if (response.status === "fulfilled") {
          methods[courseIds[index]] = response.value;
        }
      });
      setAssessmentMethods(methods);
      setMethodsLoaded(true);
    } catch (err) {
      console.error(err);

      setError(
        err.message ||
          "Failed to load faculty grade data."
      );
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!requestedEnrollmentId || enrollments.length === 0 || !methodsLoaded) return;
    const enrollment = enrollments.find(
      (item) => Number(item.id) === Number(requestedEnrollmentId)
    );
    if (enrollment) handleStartGrade(enrollment);
  }, [requestedEnrollmentId, enrollments, methodsLoaded]);


  /*
  |--------------------------------------------------------------------------
  | GRADE LOOKUP
  |--------------------------------------------------------------------------
  */

  const gradeByEnrollment = useMemo(() => {
    const map = new Map();

    grades.forEach((grade) => {
      const enrollmentId =
        grade.enrollmentId ||
        grade.enrollment?.id;

      if (enrollmentId) {
        map.set(
          Number(enrollmentId),
          grade
        );
      }
    });

    return map;
  }, [grades]);


  /*
  |--------------------------------------------------------------------------
  | COURSE LIST
  |--------------------------------------------------------------------------
  */

  const courses = useMemo(() => {
    const map = new Map();

    enrollments.forEach((enrollment) => {
      const course =
        enrollment.course;

      if (course?.id) {
        map.set(
          Number(course.id),
          course
        );
      }
    });

    return Array.from(map.values()).sort(
      (a, b) =>
        String(a.courseCode || "")
          .localeCompare(
            String(b.courseCode || "")
          )
    );
  }, [enrollments]);


  /*
  |--------------------------------------------------------------------------
  | FILTER ENROLLMENTS
  |--------------------------------------------------------------------------
  */

  const filteredEnrollments = useMemo(() => {
    const normalizedSearch =
      search.trim().toLowerCase();

    // Collapse duplicate active registrations from legacy data, choosing the
    // enrollment with a grade record first so an existing draft stays editable.
    const uniqueEnrollments = new Map();
    enrollments
      .filter((enrollment) =>
        !enrollment.status || enrollment.status === "ENROLLED"
      )
      .forEach((enrollment) => {
        const courseId = enrollment.courseId || enrollment.course?.id;
        const studentIdentity = getStudentIdentity(enrollment.student, enrollment);
        const offering = `course:${courseId}`;
        const key = `${studentIdentity}:${offering}`;
        const existing = uniqueEnrollments.get(key);
        const hasGrade = Boolean(gradeByEnrollment.get(Number(enrollment.id)));
        const existingHasGrade = existing
          ? Boolean(gradeByEnrollment.get(Number(existing.id)))
          : false;
        if (
          !existing ||
          (hasGrade && !existingHasGrade) ||
          (hasGrade === existingHasGrade && Number(enrollment.id) > Number(existing.id))
        ) {
          uniqueEnrollments.set(key, enrollment);
        }
      });

    return Array.from(uniqueEnrollments.values())
      .filter((enrollment) => {
        if (
          courseFilter !== "ALL" &&
          String(
            enrollment.courseId ||
              enrollment.course?.id
          ) !== courseFilter
        ) {
          return false;
        }

        const grade =
          gradeByEnrollment.get(
            Number(enrollment.id)
          );

        if (
          statusFilter !== "ALL"
        ) {
          const status =
            grade?.gradeStatus ||
            "NOT_STARTED";

          if (
            status !== statusFilter
          ) {
            return false;
          }
        }

        if (!normalizedSearch) {
          return true;
        }

        const student =
          enrollment.student;

        const studentName =
          `${student?.firstName || ""} ${
            student?.lastName || ""
          }`.trim();

        const values = [
          student?.studentId,
          student?.email,
          studentName,
          enrollment.course?.courseCode,
          enrollment.course?.courseName,
          enrollment.courseSection?.sectionCode,
        ];

        return values.some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(normalizedSearch)
        );
      })
      .sort((a, b) => {
        const aName =
          `${a.student?.firstName || ""} ${
            a.student?.lastName || ""
          }`;

        const bName =
          `${b.student?.firstName || ""} ${
            b.student?.lastName || ""
          }`;

        return aName.localeCompare(bName);
      });
  }, [
    enrollments,
    gradeByEnrollment,
    search,
    courseFilter,
    statusFilter,
  ]);

  const courseSubmissionSummary = useMemo(() => {
    if (courseFilter === "ALL") return { ready: 0, incomplete: 0 };
    const candidates = enrollments
      .filter((enrollment) =>
        enrollment.status === "ENROLLED" &&
        String(enrollment.courseId || enrollment.course?.id) === courseFilter
      )
      .map((enrollment) => gradeByEnrollment.get(Number(enrollment.id)))
      .filter((grade) => grade && ["DRAFT", "RETURNED", "PUBLISHED"].includes(grade.gradeStatus));
    const ready = candidates.filter((grade) =>
      grade.totalScore !== null && grade.totalScore !== undefined &&
      Boolean(grade.letterGrade) &&
      grade.gradePoints !== null && grade.gradePoints !== undefined
    ).length;
    return { ready, incomplete: candidates.length - ready };
  }, [enrollments, gradeByEnrollment, courseFilter]);


  /*
  |--------------------------------------------------------------------------
  | STATISTICS
  |--------------------------------------------------------------------------
  */

  const statistics = useMemo(() => {
    let drafts = 0;
    let returned = 0;
    let completed = 0;
    let notStarted = 0;

    enrollments.forEach((enrollment) => {
      if (
        enrollment.status !==
        "ENROLLED"
      ) {
        return;
      }

      const grade =
        gradeByEnrollment.get(
          Number(enrollment.id)
        );

      if (!grade) {
        notStarted++;
      } else if (
        grade.gradeStatus === "DRAFT"
      ) {
        drafts++;
      } else if (
        grade.gradeStatus === "RETURNED"
      ) {
        returned++;
      } else {
        completed++;
      }
    });

    return {
      total: enrollments.filter(
        (item) =>
          item.status === "ENROLLED"
      ).length,
      drafts,
      returned,
      completed,
      notStarted,
    };
  }, [
    enrollments,
    gradeByEnrollment,
  ]);

  const handleSubmitCourseGrades = async () => {
    if (courseFilter === "ALL" || !courseSubmissionSummary.ready) return;
    const course = courses.find((item) => String(item.id) === courseFilter);
    const courseLabel = course ? `${course.courseCode} — ${course.courseName}` : "this course";
    const confirmed = window.confirm(
      `Submit ${courseSubmissionSummary.ready} complete grade draft(s) for ${courseLabel} to the Department Head?\n\nOnly this course will be included. Incomplete drafts remain unsubmitted.`
    );
    if (!confirmed) return;
    try {
      setSubmittingCourse(true);
      setError("");
      setSuccess("");
      const result = await submitCourseGrades(courseFilter);
      const incompleteNote = result.incompleteCount
        ? ` ${result.incompleteCount} incomplete draft(s) remain in Draft.`
        : "";
      setSuccess(`${result.message}${incompleteNote}`);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to submit course grades.");
    } finally {
      setSubmittingCourse(false);
    }
  };


  /*
  |--------------------------------------------------------------------------
  | OPEN CREATE FORM
  |--------------------------------------------------------------------------
  */

  const openGradeForm = (enrollment) => {
    const existingGrade =
      gradeByEnrollment.get(
        Number(enrollment.id)
      );

    if (existingGrade) {
      handleEditGrade(
        enrollment,
        existingGrade
      );

      return;
    }

    setSelectedEnrollment(
      enrollment
    );

    setEditingGrade(null);

    setForm({
      enrollmentId:
        String(enrollment.id),
      midExam: "",
      quiz: "",
      finalExam: "",
      labExam: "",
      assignment: "",
      totalScore: "",
      letterGrade: "",
    });

    setError("");
    setSuccess("");
  };


  const openAssessmentMethod = (course, enrollment = null) => {
    const saved = assessmentMethods[Number(course.id)]?.assessmentMethod || {};
    setMethodCourse(course);
    setMethodForm({
      midExamWeight: saved.midExamWeight ?? "",
      quizWeight: saved.quizWeight ?? "",
      finalExamWeight: saved.finalExamWeight ?? "",
      labExamWeight: saved.labExamWeight ?? "",
      assignmentWeight: saved.assignmentWeight ?? "",
    });
    setPendingEnrollment(enrollment);
    setShowMethodModal(true);
  };

  const handleStartGrade = (enrollment) => {
    const method = assessmentMethods[Number(enrollment.course?.id)];
    if (!method?.configured) {
      setError("Set the assessment method for this course before grading students.");
      openAssessmentMethod(enrollment.course, enrollment);
      return;
    }
    openGradeForm(enrollment);
  };

  const handleSaveAssessmentMethod = async (event) => {
    event.preventDefault();
    if (!methodCourse) return;
    try {
      setSaving(true);
      setError("");
      const keys = ["midExamWeight", "quizWeight", "finalExamWeight", "labExamWeight", "assignmentWeight"];
      const weights = Object.fromEntries(keys.map((key) => [key, methodForm[key] === "" ? 0 : Number(methodForm[key])]));
      const values = Object.values(weights);
      if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 100)) throw new Error("Each allocation must be between 0 and 100%.");
      const total = values.reduce((sum, value) => sum + value, 0);
      if (Math.abs(total - 100) > 0.01) throw new Error(`Assessment allocations must total exactly 100%. Current total: ${total.toFixed(2)}%.`);
      const response = await saveCourseAssessmentMethod(methodCourse.id, weights);
      const savedMethod = { ...response, assessmentMethod: response.assessmentMethod || weights, configured: true };
      setAssessmentMethods((current) => ({ ...current, [Number(methodCourse.id)]: savedMethod }));
      setSuccess("Assessment method saved for this course. It will be used for every student.");
      setShowMethodModal(false);
      const pending = pendingEnrollment;
      setPendingEnrollment(null);
      if (pending) openGradeForm(pending);
    } catch (err) {
      setError(err.message || "Failed to save course assessment method.");
    } finally {
      setSaving(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | OPEN EDIT FORM
  |--------------------------------------------------------------------------
  */

  const handleEditGrade = (
    enrollment,
    grade
  ) => {
    if (
      !["DRAFT", "RETURNED"].includes(
        grade?.gradeStatus
      )
    ) {
      setError(
        `This grade cannot be edited because its status is ${grade?.gradeStatus || "unknown"}.`
      );

      return;
    }

    setSelectedEnrollment(
      enrollment
    );

    setEditingGrade(grade);

    setForm({
      enrollmentId:
        String(enrollment.id),

      midExam: grade.midExam ?? "",
      quiz: grade.quiz ?? "",
      finalExam: grade.finalExam ?? "",
      labExam: grade.labExam ?? "",
      assignment: grade.assignment ?? "",
      midExamWeight: grade.midExamWeight ?? "",
      quizWeight: grade.quizWeight ?? "",
      finalExamWeight: grade.finalExamWeight ?? "",
      labExamWeight: grade.labExamWeight ?? "",
      assignmentWeight: grade.assignmentWeight ?? "",

      totalScore:
        grade.totalScore ??
        "",

      letterGrade:
        grade.letterGrade ||
        "",
    });

    setError("");
    setSuccess("");
  };


  /*
  |--------------------------------------------------------------------------
  | CLOSE FORM
  |--------------------------------------------------------------------------
  */

  const closeForm = () => {
    if (saving) {
      return;
    }

    setSelectedEnrollment(
      null
    );

    setEditingGrade(null);

    setForm(
      EMPTY_FORM
    );
  };


  /*
  |--------------------------------------------------------------------------
  | FORM CHANGE
  |--------------------------------------------------------------------------
  */

  const handleChange = (
    event
  ) => {
    const {
      name,
      value,
    } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };


  /*
  |--------------------------------------------------------------------------
  | SAVE GRADE
  |--------------------------------------------------------------------------
  */

  const handleSubmit = async (
    event
  ) => {
    event.preventDefault();

    if (!selectedEnrollment) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        enrollmentId:
          Number(
            selectedEnrollment.id
          ),

        midExam: form.midExam === "" ? null : Number(form.midExam),
        quiz: form.quiz === "" ? null : Number(form.quiz),
        finalExam: form.finalExam === "" ? null : Number(form.finalExam),
        labExam: form.labExam === "" ? null : Number(form.labExam),
        assignment: form.assignment === "" ? null : Number(form.assignment),
      };


      const marks = [payload.midExam, payload.quiz, payload.finalExam, payload.labExam, payload.assignment];
      const weights = ["midExam", "quiz", "finalExam", "labExam", "assignment"].map(
        (key) => Number(currentMethod[`${key}Weight`]) || 0
      );
      if (marks.some((value, index) => value !== null && (!Number.isFinite(value) || value < 0 || value > weights[index]))) {
        throw new Error("Each student score must be between 0 and the allocation for that assessment component.");
      }


      if (
        editingGrade
      ) {
        await updateGrade(
          editingGrade.id,
          {
            midExam: payload.midExam,
            quiz: payload.quiz,
            finalExam: payload.finalExam,
            labExam: payload.labExam,
            assignment: payload.assignment,
          }
        );

        setSuccess(
          "Grade draft updated successfully."
        );
      } else {
        await createGrade(
          payload
        );

        setSuccess(
          "Grade draft created successfully."
        );
      }

      await loadData();

      setTimeout(() => {
        closeForm();
      }, 700);

    } catch (err) {
      console.error(err);

      setError(
        err.message ||
          "Failed to save grade."
      );
    } finally {
      setSaving(false);
    }
  };


  /*
  |--------------------------------------------------------------------------
  | GRADE POINT
  |--------------------------------------------------------------------------
  */

  const assessmentComponents = [
    { key: "midExam", label: "Mid Exam" },
    { key: "quiz", label: "Quiz" },
    { key: "finalExam", label: "Final Exam" },
    { key: "labExam", label: "Lab Exam" },
    { key: "assignment", label: "Assignment" },
  ];
  const currentMethod = assessmentMethods[Number(selectedEnrollment?.course?.id)]?.assessmentMethod || {};
  const allocationTotal = assessmentComponents.reduce(
    (sum, component) => sum + (Number(currentMethod[`${component.key}Weight`]) || 0),
    0
  );
  const completeMarks = assessmentComponents.every((component) => {
    const weight = Number(currentMethod[`${component.key}Weight`]) || 0;
    return weight === 0 || form[component.key] !== "";
  });
  const weightedScore = completeMarks && Math.abs(allocationTotal - 100) <= 0.01
    ? Number(assessmentComponents.reduce((sum, component) => {
        return sum + (Number(form[component.key]) || 0);
      }, 0).toFixed(2))
    : null;
  const calculatedLetter = weightedScore === null ? null : getCalculatedLetter(weightedScore);
  const calculatedPoints = GRADE_OPTIONS.find((item) => item.letter === calculatedLetter)?.points;


  /*
  |--------------------------------------------------------------------------
  | HELPERS
  |--------------------------------------------------------------------------
  */

  const getStudentName = (
    enrollment
  ) => {
    const student =
      enrollment?.student;

    return (
      `${student?.firstName || ""} ${
        student?.lastName || ""
      }`.trim() ||
      "Unknown Student"
    );
  };


  const getCourseName = (
    enrollment
  ) => {
    const course =
      enrollment?.course;

    return (
      course?.courseName ||
      "Unknown Course"
    );
  };


  const getGradeStatus = (
    enrollment
  ) => {
    const grade =
      gradeByEnrollment.get(
        Number(enrollment.id)
      );

    return (
      grade?.gradeStatus ||
      "NOT_STARTED"
    );
  };


  const statusLabel = (
    status
  ) => {
    if (
      status ===
      "NOT_STARTED"
    ) {
      return "Not Started";
    }

    return status
      .replaceAll("_", " ")
      .replace(
        /\b\w/g,
        (letter) =>
          letter.toUpperCase()
      );
  };


  /*
  |--------------------------------------------------------------------------
  | RENDER
  |--------------------------------------------------------------------------
  */

  return (
    <div className="faculty-grade-page">

      <style>{`
        .faculty-grade-page {
          min-height: 100%;
          padding: 28px;
          background:
            radial-gradient(
              circle at top right,
              rgba(37, 99, 235, 0.08),
              transparent 32%
            ),
            #f6f8fc;
          color: #172033;
        }

        .faculty-grade-container {
          max-width: 1450px;
          margin: 0 auto;
        }

        .faculty-grade-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 24px;
          margin-bottom: 26px;
        }

        .faculty-grade-title {
          margin: 0;
          font-size: 30px;
          font-weight: 800;
          letter-spacing: -0.7px;
        }

        .faculty-grade-subtitle {
          margin: 7px 0 0;
          color: #697386;
          font-size: 14px;
          line-height: 1.6;
        }

        .refresh-button {
          border: 1px solid #dbe1ea;
          background: white;
          color: #26344d;
          padding: 11px 17px;
          border-radius: 11px;
          cursor: pointer;
          font-weight: 700;
          transition: 0.2s;
        }

        .refresh-button:hover {
          transform: translateY(-1px);
          box-shadow:
            0 8px 20px rgba(20, 35, 60, 0.08);
        }

        .submit-course-grades-button {
          border: 1px solid #2448bb;
          background: #254cc7;
          color: #fff;
          padding: 11px 15px;
          border-radius: 11px;
          cursor: pointer;
          font-weight: 750;
        }
        .submit-course-grades-button:hover:not(:disabled) { background: #1e40af; }
        .submit-course-grades-button:disabled { opacity: .55; cursor: not-allowed; }
        .course-submit-note {
          margin: -7px 2px 16px;
          color: #53627a;
          font-size: 12px;
          line-height: 1.5;
        }

        .stats-grid {
          display: grid;
          grid-template-columns:
            repeat(5, minmax(0, 1fr));
          gap: 15px;
          margin-bottom: 22px;
        }

        .stat-card {
          background: white;
          border: 1px solid #e5e9f0;
          border-radius: 16px;
          padding: 18px;
          box-shadow:
            0 5px 20px rgba(30, 45, 70, 0.04);
        }

        .stat-label {
          color: #737d8f;
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .stat-value {
          margin-top: 8px;
          font-size: 27px;
          font-weight: 800;
        }

        .toolbar {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          background: white;
          border: 1px solid #e5e9f0;
          padding: 15px;
          border-radius: 16px;
          margin-bottom: 18px;
        }

        .search-box {
          flex: 1;
          min-width: 250px;
        }

        .toolbar input,
        .toolbar select {
          width: 100%;
          height: 43px;
          border: 1px solid #dce2eb;
          border-radius: 10px;
          padding: 0 13px;
          background: #fbfcfe;
          color: #26344d;
          outline: none;
        }

        .toolbar input:focus,
        .toolbar select:focus {
          border-color: #7aa2f7;
          box-shadow:
            0 0 0 3px rgba(
              37,
              99,
              235,
              0.09
            );
        }

        .filter-box {
          width: 190px;
        }

        .table-card {
          background: white;
          border: 1px solid #e5e9f0;
          border-radius: 18px;
          overflow: hidden;
          box-shadow:
            0 8px 30px rgba(30, 45, 70, 0.05);
        }

        .table-wrapper {
          overflow-x: auto;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          min-width: 1000px;
        }

        th {
          text-align: left;
          padding: 14px 16px;
          background: #f8fafc;
          color: #667085;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.45px;
          white-space: nowrap;
        }

        td {
          padding: 15px 16px;
          border-top: 1px solid #edf0f5;
          font-size: 13px;
          vertical-align: middle;
        }

        tbody tr:hover {
          background: #fafcff;
        }

        .student-name {
          font-weight: 750;
          color: #172033;
        }

        .student-id {
          margin-top: 3px;
          color: #8a94a6;
          font-size: 11px;
        }

        .course-code {
          font-weight: 800;
          color: #315ca8;
        }

        .course-name {
          margin-top: 3px;
          color: #667085;
          max-width: 220px;
        }

        .section-badge {
          display: inline-flex;
          padding: 5px 9px;
          border-radius: 7px;
          background: #f1f5f9;
          color: #475569;
          font-size: 11px;
          font-weight: 750;
        }

        .status-badge {
          display: inline-flex;
          align-items: center;
          padding: 6px 10px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 800;
        }

        .status-not-started {
          background: #f1f5f9;
          color: #64748b;
        }

        .status-draft {
          background: #fff7ed;
          color: #c2410c;
        }

        .status-returned {
          background: #fef2f2;
          color: #b91c1c;
        }

        .status-completed {
          background: #ecfdf3;
          color: #15803d;
        }

        .grade-display {
          font-size: 16px;
          font-weight: 850;
        }

        .points-display {
          color: #6b7280;
          font-size: 12px;
        }

        .action-button {
          border: none;
          border-radius: 9px;
          padding: 8px 12px;
          cursor: pointer;
          font-size: 12px;
          font-weight: 750;
          background: #eef4ff;
          color: #2458b8;
        }

        .action-button:hover {
          background: #e2ecff;
        }

        .action-button.disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }

        .message {
          margin-bottom: 16px;
          padding: 13px 15px;
          border-radius: 11px;
          font-size: 13px;
          font-weight: 650;
        }

        .error-message {
          background: #fff1f2;
          color: #be123c;
          border: 1px solid #fecdd3;
        }

        .success-message {
          background: #ecfdf5;
          color: #047857;
          border: 1px solid #a7f3d0;
        }

        .loading-state,
        .empty-state {
          padding: 60px 20px;
          text-align: center;
          color: #7b8495;
        }

        .modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.5);
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 12px;
          z-index: 1000;
        }

        .grade-modal {
          width: min(560px, 100%);
          max-height: calc(100dvh - 24px);
          background: white;
          border-radius: 20px;
          box-shadow:
            0 25px 70px rgba(15, 23, 42, 0.25);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .grade-modal form {
          display: flex;
          flex-direction: column;
          min-height: 0;
          overflow: hidden;
        }

        .modal-header {
          padding: 22px 24px;
          border-bottom: 1px solid #edf0f5;
          display: flex;
          justify-content: space-between;
          gap: 15px;
        }

        .modal-title {
          margin: 0;
          font-size: 19px;
          font-weight: 800;
        }

        .modal-subtitle {
          margin-top: 5px;
          color: #7b8495;
          font-size: 12px;
        }

        .close-button {
          border: none;
          background: #f1f5f9;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          cursor: pointer;
          font-size: 18px;
          color: #475569;
        }

        .modal-body {
          padding: 24px;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
        }

        .student-summary {
          padding: 14px;
          background: #f8fafc;
          border-radius: 12px;
          margin-bottom: 20px;
        }

        .student-summary strong {
          display: block;
          font-size: 14px;
        }

        .student-summary span {
          color: #7b8495;
          font-size: 12px;
        }

        .form-group {
          margin-bottom: 17px;
        }

        .form-label {
          display: block;
          margin-bottom: 7px;
          font-size: 12px;
          font-weight: 800;
          color: #344054;
        }

        .assessment-heading {
          margin: 4px 0 16px;
          padding: 12px 14px;
          border-radius: 10px;
          background: #eff6ff;
          color: #1d4ed8;
          font-size: 12px;
        }

        .assessment-heading strong,
        .assessment-heading span {
          display: block;
        }

        .assessment-heading span {
          margin-top: 4px;
          color: #64748b;
          font-size: 11px;
        }

        .assessment-total {
          margin: 4px 0 18px;
          padding: 11px 13px;
          border-radius: 9px;
          background: #f8fafc;
          color: #0f172a;
          font-size: 13px;
          font-weight: 800;
        }

        .form-input,
        .form-select {
          width: 100%;
          height: 45px;
          box-sizing: border-box;
          border: 1px solid #dce2eb;
          border-radius: 10px;
          padding: 0 13px;
          outline: none;
          font-size: 14px;
          background: white;
        }

        .form-input:focus,
        .form-select:focus {
          border-color: #6d9df7;
          box-shadow:
            0 0 0 3px rgba(
              37,
              99,
              235,
              0.08
            );
        }

        .points-preview {
          margin-top: 8px;
          padding: 10px 12px;
          border-radius: 9px;
          background: #f0f6ff;
          color: #2856a3;
          font-size: 12px;
          font-weight: 750;
        }

        .modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding: 18px 24px;
          border-top: 1px solid #edf0f5;
          flex: 0 0 auto;
          background: #fff;
        }

        .cancel-button,
        .save-button {
          border: none;
          border-radius: 10px;
          padding: 11px 17px;
          font-weight: 750;
          cursor: pointer;
        }

        .cancel-button {
          background: #f1f5f9;
          color: #475569;
        }

        .save-button {
          background: #2458b8;
          color: white;
        }

        .save-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @media (max-width: 1050px) {
          .stats-grid {
            grid-template-columns:
              repeat(3, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .faculty-grade-page {
            padding: 16px;
          }

          .faculty-grade-header {
            flex-direction: column;
          }

          .stats-grid {
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
          }

          .filter-box {
            width: 100%;
          }

          .faculty-grade-title {
            font-size: 24px;
          }
        }
      `}</style>


      <div className="faculty-grade-container">

        <div className="faculty-grade-header">

          <div>
            <h1 className="faculty-grade-title">
              Lecturer Grade Entry
            </h1>

            <p className="faculty-grade-subtitle">
              Enter and manage grade drafts for
              students enrolled in your assigned
              course sections.
            </p>
          </div>

          <button
            className="refresh-button"
            onClick={loadData}
            disabled={loading}
          >
            ↻ Refresh
          </button>

        </div>


        {error && (
          <div className="message error-message">
            {error}
          </div>
        )}


        {success && (
          <div className="message success-message">
            {success}
          </div>
        )}


        <div className="stats-grid">

          <div className="stat-card">
            <div className="stat-label">
              Enrolled Students
            </div>

            <div className="stat-value">
              {statistics.total}
            </div>
          </div>


          <div className="stat-card">
            <div className="stat-label">
              Not Started
            </div>

            <div className="stat-value">
              {statistics.notStarted}
            </div>
          </div>


          <div className="stat-card">
            <div className="stat-label">
              Drafts
            </div>

            <div className="stat-value">
              {statistics.drafts}
            </div>
          </div>


          <div className="stat-card">
            <div className="stat-label">
              Returned
            </div>

            <div className="stat-value">
              {statistics.returned}
            </div>
          </div>


          <div className="stat-card">
            <div className="stat-label">
              Completed
            </div>

            <div className="stat-value">
              {statistics.completed}
            </div>
          </div>

        </div>


        <div className="toolbar">

          <div className="search-box">
            <input
              type="text"
              placeholder="Search student, ID, course or section..."
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
            />
          </div>


          <div className="filter-box">
            <select
              value={courseFilter}
              onChange={(event) =>
                setCourseFilter(
                  event.target.value
                )
              }
            >
              <option value="ALL">
                All Courses
              </option>

              {courses.map((course) => (
                <option
                  key={course.id}
                  value={course.id}
                >
                  {course.courseCode} —{" "}
                  {course.courseName}
                </option>
              ))}
            </select>
          </div>

          {courseFilter !== "ALL" && (
            <button
              className="refresh-button"
              type="button"
              onClick={() => {
                const course = courses.find((item) => String(item.id) === courseFilter);
                if (course) openAssessmentMethod(course);
              }}
            >
              Set Assessment Method
            </button>
          )}

          {courseFilter !== "ALL" && (
            <button
              className="submit-course-grades-button"
              type="button"
              onClick={handleSubmitCourseGrades}
              disabled={submittingCourse || courseSubmissionSummary.ready === 0}
            >
              {submittingCourse ? "Submitting…" : `Submit grades to Department Head (${courseSubmissionSummary.ready})`}
            </button>
          )}

          <div className="filter-box">
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value
                )
              }
            >
              <option value="ALL">
                All Statuses
              </option>

              <option value="NOT_STARTED">
                Not Started
              </option>

              <option value="DRAFT">
                Draft
              </option>

              <option value="RETURNED">
                Returned
              </option>

              <option value="PUBLISHED">
                Published
              </option>

              <option value="SENT_TO_DEPARTMENT_HEAD">
                Sent to Department Head
              </option>

              <option value="APPROVED">
                Approved
              </option>
            </select>
          </div>

        </div>

        {courseFilter !== "ALL" && (
          <p className="course-submit-note">
            This sends complete drafts for the selected course only. Search and status filters do not split or combine course submissions.
            {courseSubmissionSummary.incomplete > 0 && ` ${courseSubmissionSummary.incomplete} incomplete draft(s) will remain unsubmitted.`}
          </p>
        )}

        <div className="table-card">

          {loading ? (
            <div className="loading-state">
              Loading faculty grade records...
            </div>
          ) : filteredEnrollments.length ===
            0 ? (
            <div className="empty-state">
              No enrolled students match
              your current filters.
            </div>
          ) : (
            <div className="table-wrapper">

              <table>

                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course</th>
                    <th>Section</th>
                    <th>Score</th>
                    <th>Grade</th>
                    <th>Points</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>


                <tbody>

                  {filteredEnrollments.map(
                    (enrollment) => {
                      const grade =
                        gradeByEnrollment.get(
                          Number(
                            enrollment.id
                          )
                        );

                      const status =
                        getGradeStatus(
                          enrollment
                        );

                      const canEdit =
                        !grade ||
                        ["DRAFT", "RETURNED"].includes(
                          grade.gradeStatus
                        );

                      return (
                        <tr
                          key={
                            enrollment.id
                          }
                        >

                          <td>
                            <div className="student-name">
                              {getStudentName(
                                enrollment
                              )}
                            </div>

                            <div className="student-id">
                              {enrollment.student
                                ?.studentId ||
                                "—"}
                            </div>
                          </td>


                          <td>
                            <div className="course-code">
                              {enrollment.course
                                ?.courseCode ||
                                "—"}
                            </div>

                            <div className="course-name">
                              {getCourseName(
                                enrollment
                              )}
                            </div>
                          </td>


                          <td>
                            <span className="section-badge">
                              {enrollment
                                .courseSection
                                ?.sectionCode ||
                                "—"}
                            </span>
                          </td>


                          <td>
                            {grade?.totalScore ??
                              "—"}
                          </td>


                          <td>
                            <span className="grade-display">
                              {grade?.letterGrade ||
                                "—"}
                            </span>
                          </td>


                          <td>
                            <span className="points-display">
                              {grade?.gradePoints ??
                                "—"}
                            </span>
                          </td>


                          <td>
                            <span
                              className={`status-badge status-${status.toLowerCase()}`}
                            >
                              {statusLabel(
                                status
                              )}
                            </span>
                          </td>


                          <td>

                            {canEdit ? (
                              <button
                                className="action-button"
                                onClick={() =>
                                  handleStartGrade(
                                    enrollment
                                  )
                                }
                              >
                                {grade
                                  ? "Edit Grade"
                                  : "Enter Grade"}
                              </button>
                            ) : (
                              <button
                                className="action-button disabled"
                                disabled
                              >
                                Locked
                              </button>
                            )}

                          </td>

                        </tr>
                      );
                    }
                  )}

                </tbody>

              </table>

            </div>
          )}

        </div>

      </div>


      {selectedEnrollment && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeForm();
            }
          }}
        >

          <div className="grade-modal">

            <div className="modal-header">

              <div>
                <h2 className="modal-title">
                  {editingGrade
                    ? "Edit Grade Draft"
                    : "Enter Grade"}
                </h2>

                <div className="modal-subtitle">
                  Lecturer grade entry
                </div>
              </div>

              <button
                className="close-button"
                onClick={closeForm}
                disabled={saving}
              >
                ×
              </button>

            </div>


            <form
              onSubmit={
                handleSubmit
              }
            >

              <div className="modal-body">

                <div className="student-summary">

                  <strong>
                    {getStudentName(
                      selectedEnrollment
                    )}
                  </strong>

                  <span>
                    {
                      selectedEnrollment
                        .student
                        ?.studentId
                    }
                    {" • "}
                    {
                      selectedEnrollment
                        .course
                        ?.courseCode
                    }
                    {" • "}
                    {
                      selectedEnrollment
                        .courseSection
                        ?.sectionCode ||
                      "No section"
                    }
                  </span>

                </div>


                <div className="assessment-heading">
                  <strong>ASSESSMENT METHOD</strong>
                  <span>Course-wide allocation set by faculty. These saved weights are shared by every student in this course.</span>
                </div>

                <div className="assessment-total">
                  {assessmentComponents.map(({ key, label }) => `${label}: ${Number(currentMethod[`${key}Weight`]) || 0}%`).join(" · ")}
                </div>

                <div className="assessment-total">
                  Allocation total: {allocationTotal.toFixed(2)}%
                </div>

                <div className="assessment-heading">
                  <strong>STUDENT MARKS</strong>
                  <span>Enter points earned for each component. The maximum points equal its allocation; blank marks are allowed while the draft is incomplete.</span>
                </div>
                {assessmentComponents.map(({ key, label }) => (
                  <div className="form-group" key={`${key}-mark`}>
                    <label className="form-label">{label} mark (out of {Number(currentMethod[`${key}Weight`]) || 0})</label>
                    <input
                      className="form-input"
                      type="number"
                      name={key}
                      min="0"
                      max={Number(currentMethod[`${key}Weight`]) || 0}
                      step="0.01"
                      placeholder={`Optional; max ${Number(currentMethod[`${key}Weight`]) || 0} points`}
                      value={form[key]}
                      onChange={handleChange}
                    />
                  </div>
                ))}
                <div className="assessment-total">
                  {weightedScore === null
                    ? "Weighted final score and letter grade will appear after marks are entered for all allocated components."
                    : `Calculated final score: ${weightedScore.toFixed(2)}% · Grade: ${calculatedLetter} · ${calculatedPoints.toFixed(2)} points`}
                </div>

              </div>


              <div className="modal-footer">

                <button
                  type="button"
                  className="cancel-button"
                  onClick={
                    closeForm
                  }
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingGrade
                    ? "Update Draft"
                    : "Create Draft"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      {showMethodModal && methodCourse && (
        <div className="modal-backdrop">
          <div className="grade-modal">
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Set Assessment Method</h2>
                <div className="modal-subtitle">
                  {methodCourse.courseCode} — {methodCourse.courseName}
                </div>
              </div>
              <button className="close-button" type="button" onClick={() => setShowMethodModal(false)} disabled={saving}>×</button>
            </div>
            <form onSubmit={handleSaveAssessmentMethod}>
              <div className="modal-body">
                <div className="assessment-heading">
                  <strong>COURSE-WIDE ASSESSMENT ALLOCATION</strong>
                  <span>Set the method before entering student marks. Blank fields count as 0%; all weights together must total 100%.</span>
                </div>
                {[
                  ["midExamWeight", "Mid Exam"],
                  ["quizWeight", "Quiz"],
                  ["finalExamWeight", "Final Exam"],
                  ["labExamWeight", "Lab Exam"],
                  ["assignmentWeight", "Assignment"],
                ].map(([key, label]) => (
                  <div className="form-group" key={key}>
                    <label className="form-label" htmlFor={`method-${key}`}>{label} allocation (%)</label>
                    <input
                      id={`method-${key}`}
                      className="form-input"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      placeholder="Optional; counts as 0% when blank"
                      value={methodForm[key] ?? ""}
                      onChange={(event) => setMethodForm((current) => ({ ...current, [key]: event.target.value }))}
                    />
                  </div>
                ))}
                <div className="assessment-total">
                  Allocation total: {Object.values(methodForm).reduce((sum, value) => sum + (Number(value) || 0), 0).toFixed(2)}% (must equal 100%)
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="cancel-button" onClick={() => { setShowMethodModal(false); setPendingEnrollment(null); }} disabled={saving}>Cancel</button>
                <button type="submit" className="save-button" disabled={saving}>
                  {saving ? "Saving..." : "Save Assessment Method"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default FacultyGradeEntry;

