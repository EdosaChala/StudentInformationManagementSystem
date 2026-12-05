import { useEffect, useMemo, useState } from "react";
import Pagination from "../components/common/Pagination";

import {
  getCourses,
  getFaculty,
  createCourse,
  updateCourse,
  deleteCourse,
  getDepartments,
  getMyFacultyAssignments,
} from "../services/api";
import { getMyCourseSlips } from "../services/courseSlipService";

const EMPTY_FORM = {
  courseCode: "",
  courseName: "",
  description: "",
  creditHours: 3,
  credits: 3,
  lectureHours: 0,
  labHours: 0,
  tutorialHours: 0,
  hsHours: 0,
  category: "",
  option: "",
  remark: "",
  department: "",
  departmentId: "",
  semester: "I",
  academicYear: new Date().getFullYear(),
  maxEnrollment: 50,
  facultyId: "",
  status: "ACTIVE",
  prerequisiteIds: [],
};

function Courses() {
  const currentUser = JSON.parse(
    localStorage.getItem("sims_user") || "null"
  );

  const role = String(currentUser?.role || "").trim().toUpperCase();
  const canChooseDepartment = ["ADMIN", "REGISTRAR"].includes(role);

  const canManageCourses = [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
  ].includes(role);

  const [courses, setCourses] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(canChooseDepartment);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [courseTotal, setCourseTotal] = useState(0);
  const [courseTotalPages, setCourseTotalPages] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    const timer = window.setTimeout(() => loadData(), search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [page, pageSize, search]);

  useEffect(() => {
    if (!canManageCourses) return;
    getFaculty({ limit: 100 })
      .then((facultyData) => {
        const facultyList = Array.isArray(facultyData)
          ? facultyData
          : facultyData?.data || [];
        setFaculty(facultyList.filter((person) => person.role === "LECTURE" && person.isActive !== false));
      })
      .catch((facultyError) => console.error("Failed to load faculty:", facultyError));
  }, [canManageCourses]);

  useEffect(() => {
    if (!canChooseDepartment) return;
    let cancelled = false;
    getDepartments()
      .then((response) => {
        const list = Array.isArray(response)
          ? response
          : response?.departments || response?.data?.departments || [];
        if (!cancelled) {
          setDepartments(list.filter((department) =>
            !department.status || String(department.status).toUpperCase() === "ACTIVE"
          ));
        }
      })
      .catch((departmentError) => {
        if (!cancelled) {
          setError(departmentError.message || "Failed to load departments.");
        }
      })
      .finally(() => {
        if (!cancelled) setDepartmentsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canChooseDepartment]);

  async function loadData() {
    try {
      setLoading(true);
      setError("");
      if (role === "LECTURE") {
        const assignmentData = await getMyFacultyAssignments();
        const assignedCourses = (assignmentData?.courses || []).map((course) => {
          const relatedSections = [
            ...(course.sections || []),
            ...(assignmentData?.sections || []).filter((section) => Number(section.courseId) === Number(course.id)),
          ];
          const termLabels = [...new Set(relatedSections.map((section) => {
            const term = section.academicTerm || {};
            const year = term.academicYear || section.academicYear || course.academicYear;
            const semester = term.semester || section.semester || course.semester;
            if (!year && !semester) return "";
            const semesterLabel = semester
              ? /^semester\s/i.test(String(semester)) ? String(semester) : `Semester ${semester}`
              : "";
            return [year, semesterLabel].filter(Boolean).join(" · ");
          }).filter(Boolean))];
          const courseSemester = course.semester
            ? `${course.academicYear ? `${course.academicYear} · ` : ""}${/^semester\s/i.test(String(course.semester)) ? course.semester : `Semester ${course.semester}`}`
            : "Academic term unavailable";
          return {
            ...course,
            status: "ACTIVE",
            creditHours: course.creditHours ?? course.credits ?? 0,
            credits: course.credits ?? course.creditHours ?? 0,
            department: course.department || currentUser?.department?.name || currentUser?.department || "",
            faculty: {
              firstName: currentUser?.firstName || "",
              lastName: currentUser?.lastName || "",
            },
            semester: termLabels.length ? termLabels.join(", ") : courseSemester,
          };
        });
        const searchText = search.trim().toLowerCase();
        const filtered = searchText
          ? assignedCourses.filter((course) => `${course.courseCode} ${course.courseName} ${course.department}`.toLowerCase().includes(searchText))
          : assignedCourses;
        setCourses(filtered.slice((page - 1) * pageSize, page * pageSize));
        setCourseTotal(filtered.length);
        setCourseTotalPages(Math.max(1, Math.ceil(filtered.length / pageSize)));
        return;
      }
      if (role === "STUDENT") {
        const slipData = await getMyCourseSlips();
        const slips = Array.isArray(slipData?.slips) ? slipData.slips : [];
        const byCourse = new Map();
        for (const slip of slips) {
          const batch = slip.batch || {};
          const term = batch.academicTerm || {};
          for (const item of slip.items || []) {
            const id = Number(item.courseId || item.id);
            const key = Number.isFinite(id) && id > 0 ? String(id) : String(item.courseCode || item.courseName || "");
            if (!key) continue;
            const termId = Number(batch.academicTermId || term.id);
            const matchingSection = (item.course?.sections || []).find((section) =>
              section.faculty && (!termId || Number(section.academicTermId) === termId)
            );
            const assignedFaculty = item.course?.faculty || matchingSection?.faculty || null;
            const course = byCourse.get(key) || {
              id: key,
              courseCode: item.courseCode || "—",
              courseName: item.courseName || "Course",
              creditHours: Number(item.creditHours ?? item.credits) || 0,
              department: batch.department?.name || currentUser?.department?.name || currentUser?.department || "",
              status: "ON COURSE SLIP",
              faculty: assignedFaculty,
              prerequisites: [],
              semester: "",
              description: "",
            };
            const termLabel = [term.academicYear, term.semester && `Semester ${term.semester}`].filter(Boolean).join(" · ");
            if (termLabel && !course.semester.split(" | ").includes(termLabel)) {
              course.semester = course.semester ? `${course.semester} | ${termLabel}` : termLabel;
            }
            if (!course.faculty && assignedFaculty) course.faculty = assignedFaculty;
            byCourse.set(key, course);
          }
        }
        const studentCourses = [...byCourse.values()].sort((a, b) => String(a.courseCode).localeCompare(String(b.courseCode)));
        const searchText = search.trim().toLowerCase();
        const filtered = searchText
          ? studentCourses.filter((course) => `${course.courseCode} ${course.courseName} ${course.department}`.toLowerCase().includes(searchText))
          : studentCourses;
        setCourses(filtered.slice((page - 1) * pageSize, page * pageSize));
        setCourseTotal(filtered.length);
        setCourseTotalPages(Math.max(1, Math.ceil(filtered.length / pageSize)));
        return;
      }
      const courseData = await getCourses({ page, limit: pageSize, search });
      const courseList = Array.isArray(courseData)
        ? courseData
        : courseData?.courses || [];
      setCourses(courseList);
      setCourseTotal(courseData?.pagination?.totalItems ?? courseList.length);
      setCourseTotalPages(courseData?.pagination?.totalPages ?? Math.max(1, Math.ceil(courseList.length / pageSize)));
    } catch (err) {
      setError(err.message || "Failed to load courses.");
    } finally {
      setLoading(false);
    }
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function togglePrerequisite(courseId) {
    const id = Number(courseId);

    setForm((previous) => {
      const alreadySelected =
        previous.prerequisiteIds.includes(id);

      return {
        ...previous,

        prerequisiteIds: alreadySelected
          ? previous.prerequisiteIds.filter(
              (item) => item !== id
            )
          : [...previous.prerequisiteIds, id],
      };
    });
  }

  function openCreate() {
    setEditingId(null);

    // Department Heads inherit their assigned department; Admin and Registrar select one.
    const userDepartmentName = typeof currentUser?.department === "string"
      ? currentUser.department
      : currentUser?.department?.name || "";

    const userDepartmentId =
      currentUser?.departmentId || currentUser?.department?.id || "";

    setForm({
      ...EMPTY_FORM,
      department: userDepartmentName,
      departmentId: userDepartmentId ? String(userDepartmentId) : "",
      academicYear: new Date().getFullYear(),
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEdit(course) {
    setEditingId(course.id);

    setForm({
      courseCode: course.courseCode || "",
      courseName: course.courseName || "",
      description: course.description || "",
      creditHours: course.creditHours || 3,
      credits: course.credits ?? course.creditHours ?? 3,
      lectureHours: course.lectureHours ?? 0,
      labHours: course.labHours ?? 0,
      tutorialHours: course.tutorialHours ?? 0,
      hsHours: course.hsHours ?? 0,
      category: course.category || "",
      option: course.option || "",
      remark: course.remark || "",
      department: course.department || "",
      departmentId: course.departmentId
        ? String(course.departmentId)
        : "",
      semester: course.semester || "I",
      academicYear:
        course.academicYear || new Date().getFullYear(),
      maxEnrollment: course.maxEnrollment || 50,
      facultyId: course.facultyId
        ? String(course.facultyId)
        : course.faculty?.id
        ? String(course.faculty.id)
        : "",
      status: course.status || "ACTIVE",
      prerequisiteIds: Array.isArray(course.prerequisites)
        ? course.prerequisites.map((item) => Number(item.id))
        : [],
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.courseCode.trim() || !form.courseName.trim()) {
      setError(
        "Course code and course name are required."
      );
      return;
    }

    if (!form.creditHours || Number(form.creditHours) <= 0) {
      setError("Credit hours must be greater than zero.");
      return;
    }

    if (canChooseDepartment && !form.departmentId) {
      setError("Select a department before creating the course.");
      return;
    }

    try {
      setSaving(true);

      const courseData = {
        courseCode: form.courseCode.trim(),
        courseName: form.courseName.trim(),
        description: form.description.trim(),
        creditHours: Number(form.creditHours),
        credits: Number(form.credits),
        lectureHours: Number(form.lectureHours),
        labHours: Number(form.labHours),
        tutorialHours: Number(form.tutorialHours),
        hsHours: Number(form.hsHours),
        category: form.category.trim(),
        option: form.option.trim(),
        remark: form.remark.trim(),
        department: form.department.trim(),
        departmentId: form.departmentId
          ? Number(form.departmentId)
          : null,
        semester: form.semester.trim(),
        academicYear: Number(form.academicYear),
        maxEnrollment: Number(form.maxEnrollment),
        facultyId: form.facultyId
          ? Number(form.facultyId)
          : null,
        status: form.status,
        prerequisiteIds: form.prerequisiteIds,
      };

      if (editingId) {
        await updateCourse(editingId, courseData);
        setSuccess("Course updated successfully.");
      } else {
        await createCourse(courseData);
        setSuccess("Course created successfully.");
      }

      closeForm();
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to save course.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(course) {
    const confirmed = window.confirm(
      `Delete ${course.courseCode} - ${course.courseName}?`
    );

    if (!confirmed) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await deleteCourse(course.id);

      setSuccess("Course deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to delete course.");
    } finally {
      setSaving(false);
    }
  }

  const filteredCourses = useMemo(() => {
    const text = search.trim().toLowerCase();

    if (!text) return courses;

    return courses.filter((course) => {
      const code = String(course.courseCode || "").toLowerCase();
      const name = String(course.courseName || "").toLowerCase();
      const department = String(course.department || "").toLowerCase();

      return (
        code.includes(text) ||
        name.includes(text) ||
        department.includes(text)
      );
    });
  }, [courses, search]);

  const activeCourses = ["LECTURE", "STUDENT"].includes(role)
    ? courseTotal
    : courses.filter((course) => course.status === "ACTIVE").length;

  const totalCredits = courses.reduce(
    (sum, course) => sum + Number(course.creditHours || 0),
    0
  );

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          Loading courses...
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.headerRow}>
        <div>
          <h1 style={styles.title}>Courses</h1>

          <p style={styles.subtitle}>
            {role === "LECTURE"
              ? "Only courses and sections assigned to your faculty account are shown."
              : role === "STUDENT"
                ? "All courses listed on your course slips are shown here."
                : "Manage course offerings, faculty assignments, and prerequisite requirements."}
          </p>
        </div>

        {canManageCourses && (
          <button
            type="button"
            style={styles.primaryButton}
            onClick={openCreate}
          >
            + Add Course
          </button>
        )}
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {success && (
        <div style={styles.successBox}>{success}</div>
      )}

      <div style={styles.statsGrid}>
        <StatCard
          label="Total Courses"
          value={courseTotal}
        />

        <StatCard
          label="Active on Page"
          value={activeCourses}
        />

        <StatCard
          label="Page Credit Hours"
          value={totalCredits}
        />

        <StatCard
          label="Search Results"
          value={courseTotal}
        />
      </div>

      {showForm && canManageCourses && (
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                {editingId ? "Edit Course" : "Create Course"}
              </h2>

              <p style={styles.sectionSubtitle}>
                Define course details, faculty, and
                prerequisites.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={styles.form}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Course Code</label>

              <input
                name="courseCode"
                value={form.courseCode}
                onChange={handleChange}
                placeholder="SE201"
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Course Name</label>

              <input
                name="courseName"
                value={form.courseName}
                onChange={handleChange}
                placeholder="Data Structures"
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Credit Hours</label>

              <input
                type="number"
                name="creditHours"
                min="1"
                max="12"
                value={form.creditHours}
                onChange={handleChange}
                style={styles.input}
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>CP</label>
              <input
                type="number"
                name="credits"
                min="0"
                step="0.01"
                value={form.credits}
                onChange={handleChange}
                style={styles.input}
              />
            </div>

            {[
              ["lectureHours", "Lecture Hours"],
              ["labHours", "Laboratory Hours"],
              ["tutorialHours", "Tutorial Hours"],
              ["hsHours", "HS Hours"],
            ].map(([name, label]) => (
              <div style={styles.formGroup} key={name}>
                <label style={styles.label}>{label}</label>
                <input
                  type="number"
                  name={name}
                  min="0"
                  step="0.01"
                  value={form[name]}
                  onChange={handleChange}
                  style={styles.input}
                />
              </div>
            ))}

            <div style={styles.formGroup}>
              <label style={styles.label} htmlFor="course-department">
                Department
              </label>

              {canChooseDepartment ? (
                <select
                  id="course-department"
                  name="departmentId"
                  value={form.departmentId}
                  onChange={(event) => {
                    const departmentId = event.target.value;
                    const selectedDepartment = departments.find(
                      (department) => String(department.id) === departmentId
                    );
                    setForm((previous) => ({
                      ...previous,
                      departmentId,
                      department: selectedDepartment?.name || "",
                    }));
                  }}
                  style={styles.input}
                  required
                  disabled={departmentsLoading || departments.length === 0}
                >
                  <option value="">
                    {departmentsLoading
                      ? "Loading departments…"
                      : departments.length
                      ? "Select a department"
                      : "No active departments available"}
                  </option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}{department.code ? ` (${department.code})` : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="course-department"
                  name="department"
                  value={form.department}
                  style={{
                    ...styles.input,
                    background: "#f3f4f6",
                    color: "#6b7280",
                    cursor: "not-allowed",
                  }}
                  disabled
                  required
                />
              )}
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Semester</label>

              <select
                name="semester"
                value={form.semester}
                onChange={handleChange}
                style={styles.input}
              >
                <option value="I">Semester I</option>
                <option value="II">Semester II</option>
                <option value="III">Semester III</option>
                <option value="IV">Semester IV</option>
              </select>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Academic Year</label>

              <input
                type="number"
                name="academicYear"
                value={form.academicYear}
                onChange={handleChange}
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>
                Maximum Enrollment
              </label>

              <input
                type="number"
                name="maxEnrollment"
                min="1"
                value={form.maxEnrollment}
                onChange={handleChange}
                style={styles.input}
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Faculty</label>

              <select
                name="facultyId"
                value={form.facultyId}
                onChange={handleChange}
                style={styles.input}
              >
                <option value="">No Faculty Assigned</option>

                {faculty.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.firstName} {person.lastName} —{" "}
                    {person.email}
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Status</label>

              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                style={styles.input}
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Category</label>
              <input
                name="category"
                value={form.category}
                onChange={handleChange}
                placeholder="Core Course / Elective"
                style={styles.input}
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Option</label>
              <input
                name="option"
                value={form.option}
                onChange={handleChange}
                placeholder="Compulsory / Elective"
                style={styles.input}
              />
            </div>

            <div style={{ ...styles.formGroup, gridColumn: "1 / -1" }}>
              <label style={styles.label}>Remark</label>
              <textarea
                name="remark"
                rows={2}
                value={form.remark}
                onChange={handleChange}
                placeholder="Additional course remark"
                style={styles.textarea}
              />
            </div>

            <div
              style={{
                ...styles.formGroup,
                gridColumn: "1 / -1",
              }}
            >
              <label style={styles.label}>
                Prerequisite Courses
              </label>

              <div style={styles.prerequisiteBox}>
                {courses.length === 0 ? (
                  <div style={styles.helperText}>
                    No courses are available yet.
                  </div>
                ) : (
                  courses
                    .filter(
                      (course) =>
                        Number(course.id) !==
                        Number(editingId)
                    )
                    .map((course) => {
                      const checked =
                        form.prerequisiteIds.includes(
                          Number(course.id)
                        );

                      return (
                        <label
                          key={course.id}
                          style={styles.checkboxRow}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              togglePrerequisite(course.id)
                            }
                          />

                          <span>
                            <strong>
                              {course.courseCode}
                            </strong>{" "}
                            — {course.courseName}
                          </span>
                        </label>
                      );
                    })
                )}
              </div>

              <small style={styles.helperText}>
                Students must pass all selected prerequisite
                courses with at least 2.00 grade points before
                registration.
              </small>
            </div>

            <div
              style={{
                ...styles.formGroup,
                gridColumn: "1 / -1",
              }}
            >
              <label style={styles.label}>Description</label>

              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows="3"
                placeholder="Course description..."
                style={styles.textarea}
              />
            </div>

            <div style={styles.formActions}>
              <button
                type="submit"
                style={styles.primaryButton}
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Course"
                  : "Create Course"}
              </button>

              <button
                type="button"
                style={styles.secondaryButton}
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div style={styles.card}>
        <div style={styles.filterRow}>
          <input
            type="text"
            placeholder="Search course code, name, or department..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            style={styles.searchInput}
          />

          <button
            type="button"
            style={styles.secondaryButton}
            onClick={() => { setSearch(""); setPage(1); }}
          >
            Clear Search
          </button>
        </div>

        <div style={styles.cardHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Course Catalog
            </h2>

            <p style={styles.sectionSubtitle}>
              {filteredCourses.length} course
              {filteredCourses.length === 1 ? "" : "s"}{" "}
              displayed.
            </p>
          </div>
        </div>

        {filteredCourses.length === 0 ? (
          <div style={styles.emptyState}>
            No courses found.
          </div>
        ) : (
          <>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Code</th>
                  <th style={styles.th}>Course</th>
                  <th style={styles.th}>Credits</th>
                  <th style={styles.th}>Department</th>
                  <th style={styles.th}>Semester</th>
                  <th style={styles.th}>Prerequisites</th>
                  <th style={styles.th}>Faculty</th>
                  <th style={styles.th}>Status</th>
                  {canManageCourses && (
                    <th style={styles.th}>Actions</th>
                  )}
                </tr>
              </thead>

              <tbody>
                {filteredCourses.map((course) => (
                  <tr key={course.id}>
                    <td style={styles.td}>
                      <strong>{course.courseCode}</strong>
                    </td>

                    <td style={styles.td}>
                      {course.courseName}

                      {course.description && (
                        <div style={styles.description}>
                          {course.description}
                        </div>
                      )}
                    </td>

                    <td style={styles.td}>
                      {course.creditHours}
                    </td>

                    <td style={styles.td}>
                      {course.department}
                    </td>

                    <td style={styles.td}>
                      {course.semester}
                    </td>

                    <td style={styles.td}>
                      {course.prerequisites?.length > 0 ? (
                        <div style={styles.prerequisiteList}>
                          {course.prerequisites.map(
                            (prerequisite) => (
                              <span
                                key={prerequisite.id}
                                style={styles.prerequisiteBadge}
                              >
                                {prerequisite.courseCode}
                              </span>
                            )
                          )}
                        </div>
                      ) : (
                        <span style={styles.muted}>None</span>
                      )}
                    </td>

                    <td style={styles.td}>
                      {course.faculty
                        ? `${course.faculty.firstName} ${course.faculty.lastName}`
                        : "Not Assigned"}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={
                          course.status === "ACTIVE"
                            ? styles.activeBadge
                            : styles.inactiveBadge
                        }
                      >
                        {course.status}
                      </span>
                    </td>

                    {canManageCourses && (
                      <td style={styles.td}>
                        <div style={styles.actionGroup}>
                          <button
                            type="button"
                            style={styles.editButton}
                            onClick={() => openEdit(course)}
                          >
                            Edit
                          </button>

                          {(role === "ADMIN" ||
                            role === "REGISTRAR") && (
                            <button
                              type="button"
                              style={styles.deleteButton}
                              onClick={() => handleDelete(course)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pageSize={pageSize}
            totalCount={courseTotal}
            totalPages={courseTotalPages}
            setPage={setPage}
            setPageSize={(size) => { setPageSize(size); setPage(1); }}
          />
        </>
)}
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div style={styles.statCard}>
      <span style={styles.statLabel}>{label}</span>
      <strong style={styles.statValue}>{value}</strong>
    </div>
  );
}

const styles = {
  page: {
    padding: "28px",
    maxWidth: "1550px",
    margin: "0 auto",
  },

  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    color: "#111827",
  },

  subtitle: {
    marginTop: "8px",
    marginBottom: 0,
    color: "#6b7280",
    fontSize: "15px",
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginBottom: "18px",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "20px",
    color: "#111827",
  },

  sectionSubtitle: {
    margin: "6px 0 0",
    color: "#6b7280",
    fontSize: "13px",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "16px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "20px",
    minHeight: "90px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
  },

  statLabel: {
    color: "#6b7280",
    fontSize: "13px",
    fontWeight: "600",
  },

  statValue: {
    color: "#111827",
    fontSize: "28px",
  },

  primaryButton: {
    background: "#2563eb",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    padding: "11px 17px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
  },

  secondaryButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    padding: "10px 15px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
  },

  form: {
    display: "grid",
    gridTemplateColumns:
      "repeat(2, minmax(220px, 1fr))",
    gap: "18px",
  },

  formGroup: {
    display: "flex",
    flexDirection: "column",
  },

  label: {
    marginBottom: "7px",
    color: "#374151",
    fontSize: "13px",
    fontWeight: "600",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px",
    background: "#ffffff",
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px",
    resize: "vertical",
    fontFamily: "inherit",
  },

  prerequisiteBox: {
    maxHeight: "230px",
    overflowY: "auto",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    padding: "10px",
  },

  checkboxRow: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    padding: "8px 6px",
    cursor: "pointer",
    fontSize: "13px",
    color: "#374151",
  },

  helperText: {
    display: "block",
    marginTop: "7px",
    color: "#6b7280",
    fontSize: "12px",
  },

  formActions: {
    gridColumn: "1 / -1",
    display: "flex",
    gap: "10px",
  },

  errorBox: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "12px 14px",
    borderRadius: "8px",
    marginBottom: "18px",
  },

  successBox: {
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#15803d",
    padding: "12px 14px",
    borderRadius: "8px",
    marginBottom: "18px",
  },

  filterRow: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    flexWrap: "wrap",
  },

  searchInput: {
    flex: "1 1 300px",
    minWidth: "250px",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px",
  },

  tableWrapper: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1250px",
  },

  th: {
    textAlign: "left",
    padding: "13px",
    background: "#f3f4f6",
    borderBottom: "1px solid #e5e7eb",
    color: "#374151",
    fontSize: "13px",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "13px",
    borderBottom: "1px solid #f3f4f6",
    color: "#374151",
    fontSize: "14px",
    verticalAlign: "middle",
  },

  description: {
    marginTop: "5px",
    color: "#6b7280",
    fontSize: "12px",
  },

  prerequisiteList: {
    display: "flex",
    gap: "5px",
    flexWrap: "wrap",
  },

  prerequisiteBadge: {
    display: "inline-block",
    padding: "4px 8px",
    borderRadius: "12px",
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: "11px",
    fontWeight: "700",
  },

  activeBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#ecfdf5",
    color: "#047857",
    fontSize: "11px",
    fontWeight: "700",
  },

  inactiveBadge: {
    display: "inline-block",
    padding: "4px 9px",
    borderRadius: "14px",
    background: "#fef2f2",
    color: "#b91c1c",
    fontSize: "11px",
    fontWeight: "700",
  },

  muted: {
    color: "#9ca3af",
    fontSize: "12px",
  },

  actionGroup: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap",
  },

  editButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },

  deleteButton: {
    background: "#fef2f2",
    color: "#b91c1c",
    border: "1px solid #fecaca",
    borderRadius: "7px",
    padding: "7px 11px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },

  emptyState: {
    padding: "35px",
    textAlign: "center",
    color: "#6b7280",
    background: "#f9fafb",
    borderRadius: "8px",
  },

  loadingCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "35px",
    textAlign: "center",
    color: "#6b7280",
  },
};

export default Courses;
