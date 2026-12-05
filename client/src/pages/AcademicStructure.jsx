
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getAcademicStructure,
  getDepartments,
  getPrograms,
  getCurricula,
  getCurriculumCourses,
  getColleges,
  createCollege,
  updateCollege,
  deleteCollege,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  createProgram,
  updateProgram,
  deleteProgram,
  createCurriculum,
  updateCurriculum,
  deleteCurriculum,
  addCurriculumCourse,
  updateCurriculumCourse,
  deleteCurriculumCourse,
} from "../services/academicStructureApi";
import {
  GMAIL_EMAIL_MESSAGE,
  isValidGmailEmail,
} from "../utils/emailValidation";

const emptyCollege = {
  code: "",
  name: "",
  deanName: "",
  officeLocation: "",
  phone: "",
  email: "",
  description: "",
  status: "ACTIVE",
};

const emptyDepartment = {
  code: "",
  name: "",
  program: "",
  officeLocation: "",
  phone: "",
  email: "",
  description: "",
  status: "ACTIVE",
  durationYears: 4,
};

const emptyProgram = {
  code: "",
  name: "",
  degreeLevel: "BACHELOR",
  durationYears: 4,
  languageOfInstruction: "English",
  description: "",
  accreditationStatus: "PENDING",
  status: "ACTIVE",
};

const emptyCurriculum = {
  name: "",
  version: "1.0",
  effectiveYear: new Date().getFullYear(),
  minimumGraduationCredits: 0,
  description: "",
  status: "DRAFT",
};

const emptyCurriculumCourse = {
  courseId: "",
  yearLevel: 1,
  semester: "I",
  courseCategory: "CORE",
  isRequired: true,
  sequenceNo: "",
  notes: "",
};

function AcademicStructure() {
  const user = JSON.parse(
    localStorage.getItem("sims_user") || "null"
  );

  const role = user?.role || "";

  const canManage = [
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
  ].includes(role);

  const [colleges, setColleges] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [curricula, setCurricula] = useState([]);
  const [curriculumCourses, setCurriculumCourses] =
    useState([]);
  const [availableCourses, setAvailableCourses] =
    useState([]);

  const [selectedCollege, setSelectedCollege] =
    useState(null);
  const [selectedDepartment, setSelectedDepartment] =
    useState(null);
  const [selectedProgram, setSelectedProgram] =
    useState(null);
  const [selectedCurriculum, setSelectedCurriculum] =
    useState(null);

  const [collegeForm, setCollegeForm] =
    useState(emptyCollege);

  const [departmentForm, setDepartmentForm] =
    useState(emptyDepartment);

  const [programForm, setProgramForm] =
    useState(emptyProgram);

  const [curriculumForm, setCurriculumForm] =
    useState(emptyCurriculum);

  const [
    curriculumCourseForm,
    setCurriculumCourseForm,
  ] = useState(emptyCurriculumCourse);

  const [editingCollege, setEditingCollege] =
    useState(null);

  const [editingDepartment, setEditingDepartment] =
    useState(null);

  const [editingProgram, setEditingProgram] =
    useState(null);

  const [editingCurriculum, setEditingCurriculum] =
    useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  /*
  |--------------------------------------------------------------------------
  | Initial load
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    initializePage();
  }, []);

  async function initializePage() {
    try {
      setLoading(true);
      setError("");

      await loadColleges();
      await loadAvailableCourses();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadColleges() {
    const data = await getColleges();

    const list = data.colleges || [];

    setColleges(list);

    if (list.length > 0) {
      await selectCollege(list[0]);
    } else {
      setDepartments([]);
      setPrograms([]);
      setCurricula([]);
      setCurriculumCourses([]);
    }
  }

  async function loadAvailableCourses() {
    try {
      const token = localStorage.getItem("sims_token");

      const response = await fetch(
        "http://localhost:5000/api/courses",
        {
          headers: token
            ? {
                Authorization: `Bearer ${token}`,
              }
            : {},
        }
      );

      const data = await response.json();

      if (!response.ok) {
        return;
      }

      const list = Array.isArray(data)
        ? data
        : data.courses || [];

      setAvailableCourses(list);
    } catch (err) {
      console.error(
        "Failed to load courses:",
        err
      );
    }
  }

  function clearMessages() {
    setError("");
    setMessage("");
  }

  /*
  |--------------------------------------------------------------------------
  | Select College
  |--------------------------------------------------------------------------
  */

  async function selectCollege(college) {
    try {
      clearMessages();

      setSelectedCollege(college);

      setSelectedDepartment(null);
      setSelectedProgram(null);
      setSelectedCurriculum(null);

      setPrograms([]);
      setCurricula([]);
      setCurriculumCourses([]);

      const data = await getDepartments(
        college.id
      );

      setDepartments(
        data.departments || []
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Select Department
  |--------------------------------------------------------------------------
  */

  async function selectDepartment(department) {
    try {
      clearMessages();

      setSelectedDepartment(department);
      setEditingProgram(null);
      setProgramForm({
        ...emptyProgram,
        durationYears: Number(department.durationYears || 4),
      });

      setSelectedProgram(null);
      setSelectedCurriculum(null);

      setCurricula([]);
      setCurriculumCourses([]);

      const data = await getPrograms(
        department.id
      );

      setPrograms(
        data.programs || []
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Select Program
  |--------------------------------------------------------------------------
  */

  async function selectProgram(program) {
    try {
      clearMessages();

      setSelectedProgram(program);
      setSelectedCurriculum(null);

      setCurriculumCourses([]);

      const data = await getCurricula(
        program.id
      );

      setCurricula(
        data.curricula || []
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Select Curriculum
  |--------------------------------------------------------------------------
  */

  async function selectCurriculum(curriculum) {
    try {
      clearMessages();

      setSelectedCurriculum(curriculum);

      const data =
        await getCurriculumCourses(
          curriculum.id
        );

      setCurriculumCourses(
        data.courses || []
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | College CRUD
  |--------------------------------------------------------------------------
  */

  async function handleCollegeSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      clearMessages();

      if (!collegeForm.code.trim()) {
        throw new Error(
          "College code is required."
        );
      }

      if (!collegeForm.name.trim()) {
        throw new Error(
          "College name is required."
        );
      }

      if (collegeForm.email.trim() && !isValidGmailEmail(collegeForm.email)) {
        throw new Error(GMAIL_EMAIL_MESSAGE);
      }

      if (editingCollege) {
        await updateCollege(
          editingCollege.id,
          collegeForm
        );

        setMessage(
          "College updated successfully."
        );
      } else {
        await createCollege(
          collegeForm
        );

        setMessage(
          "College created successfully."
        );
      }

      setCollegeForm({
        ...emptyCollege,
      });

      setEditingCollege(null);

      await loadColleges();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEditCollege(college) {
    setEditingCollege(college);

    setCollegeForm({
      code: college.code || "",
      name: college.name || "",
      deanName: college.deanName || "",
      officeLocation:
        college.officeLocation || "",
      phone: college.phone || "",
      email: college.email || "",
      description:
        college.description || "",
      status:
        college.status || "ACTIVE",
    });
  }

  async function handleDeleteCollege(college) {
    const confirmed = window.confirm(
      `Delete college "${college.name}"?`
    );

    if (!confirmed) {
      return;
    }

    try {
      clearMessages();

      await deleteCollege(college.id);

      setMessage(
        "College deleted successfully."
      );

      await loadColleges();
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Department CRUD
  |--------------------------------------------------------------------------
  */

  async function handleDepartmentSubmit(event) {
    event.preventDefault();

    if (!selectedCollege) {
      setError(
        "Select a college first."
      );
      return;
    }

    try {
      setSaving(true);
      clearMessages();

      if (!departmentForm.code.trim()) {
        throw new Error(
          "Department code is required."
        );
      }

      if (!departmentForm.name.trim()) {
        throw new Error(
          "Department name is required."
        );
      }

      const durationYears = Number(departmentForm.durationYears);
      if (!Number.isInteger(durationYears) || durationYears < 1 || durationYears > 10) {
        throw new Error("Department duration must be a whole number from 1 to 10 years.");
      }

      const payload = {
        ...departmentForm,
        durationYears,
        collegeId:
          selectedCollege.id,
      };

      if (editingDepartment) {
        await updateDepartment(
          editingDepartment.id,
          payload
        );

        setMessage(
          "Department updated successfully."
        );
      } else {
        await createDepartment(
          payload
        );

        setMessage(
          "Department created successfully."
        );
      }

      setDepartmentForm({
        ...emptyDepartment,
      });

      setEditingDepartment(null);

      await selectCollege(
        selectedCollege
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEditDepartment(department) {
    setEditingDepartment(department);

    setDepartmentForm({
      code: department.code || "",
      name: department.name || "",
      program: department.program || "",
      officeLocation:
        department.officeLocation || "",
      phone: department.phone || "",
      email:
        department.email || "",
      description:
        department.description || "",
      status:
        department.status || "ACTIVE",
      durationYears: Number(department.durationYears || 4),
    });
  }

  async function handleDeleteDepartment(
    department
  ) {
    const confirmed = window.confirm(
      `Delete department "${department.name}"?`
    );

    if (!confirmed) {
      return;
    }

    try {
      clearMessages();

      await deleteDepartment(
        department.id
      );

      setMessage(
        "Department deleted successfully."
      );

      setSelectedDepartment(null);

      await selectCollege(
        selectedCollege
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Program CRUD
  |--------------------------------------------------------------------------
  */

  async function handleProgramSubmit(event) {
    event.preventDefault();

    if (!selectedDepartment) {
      setError(
        "Select a department first."
      );
      return;
    }

    try {
      setSaving(true);
      clearMessages();

      if (!programForm.code.trim()) {
        throw new Error(
          "Program code is required."
        );
      }

      if (!programForm.name.trim()) {
        throw new Error(
          "Program name is required."
        );
      }

      if (Number(programForm.durationYears) > Number(selectedDepartment.durationYears || 4)) {
        throw new Error(`Program duration cannot exceed this department's ${selectedDepartment.durationYears}-year limit.`);
      }

      const payload = {
        ...programForm,

        departmentId:
          selectedDepartment.id,

        durationYears: Number(
          programForm.durationYears
        ),
      };

      if (editingProgram) {
        await updateProgram(
          editingProgram.id,
          payload
        );

        setMessage(
          "Program updated successfully."
        );
      } else {
        await createProgram(payload);

        setMessage(
          "Program created successfully."
        );
      }

      setProgramForm({
        ...emptyProgram,
        durationYears: Number(selectedDepartment.durationYears || 4),
      });

      setEditingProgram(null);

      await selectDepartment(
        selectedDepartment
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEditProgram(program) {
    setEditingProgram(program);

    setProgramForm({
      code: program.code || "",
      name: program.name || "",
      degreeLevel:
        program.degreeLevel ||
        "BACHELOR",

      durationYears:
        program.durationYears ||
        4,

      languageOfInstruction:
        program.languageOfInstruction ||
        "English",

      description:
        program.description || "",

      accreditationStatus:
        program.accreditationStatus ||
        "PENDING",

      status:
        program.status || "ACTIVE",
    });
  }

  async function handleDeleteProgram(program) {
    const confirmed = window.confirm(
      `Delete program "${program.name}"?`
    );

    if (!confirmed) {
      return;
    }

    try {
      clearMessages();

      await deleteProgram(program.id);

      setMessage(
        "Program deleted successfully."
      );

      setSelectedProgram(null);

      await selectDepartment(
        selectedDepartment
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Curriculum CRUD
  |--------------------------------------------------------------------------
  */

  async function handleCurriculumSubmit(event) {
    event.preventDefault();

    if (!selectedProgram) {
      setError(
        "Select a program first."
      );
      return;
    }

    try {
      setSaving(true);
      clearMessages();

      if (!curriculumForm.name.trim()) {
        throw new Error(
          "Curriculum name is required."
        );
      }

      const payload = {
        ...curriculumForm,

        programId:
          selectedProgram.id,

        effectiveYear: Number(
          curriculumForm.effectiveYear
        ),

        minimumGraduationCredits:
          Number(
            curriculumForm
              .minimumGraduationCredits
          ),
      };

      if (editingCurriculum) {
        await updateCurriculum(
          editingCurriculum.id,
          payload
        );

        setMessage(
          "Curriculum updated successfully."
        );
      } else {
        await createCurriculum(
          payload
        );

        setMessage(
          "Curriculum created successfully."
        );
      }

      setCurriculumForm({
        ...emptyCurriculum,
      });

      setEditingCurriculum(null);

      await selectProgram(
        selectedProgram
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEditCurriculum(
    curriculum
  ) {
    setEditingCurriculum(
      curriculum
    );

    setCurriculumForm({
      name:
        curriculum.name || "",

      version:
        curriculum.version ||
        "1.0",

      effectiveYear:
        curriculum.effectiveYear ||
        new Date().getFullYear(),

      minimumGraduationCredits:
        curriculum.minimumGraduationCredits ||
        0,

      description:
        curriculum.description ||
        "",

      status:
        curriculum.status ||
        "DRAFT",
    });
  }

  async function handleDeleteCurriculum(
    curriculum
  ) {
    const confirmed = window.confirm(
      `Delete curriculum "${curriculum.name}"?`
    );

    if (!confirmed) {
      return;
    }

    try {
      clearMessages();

      await deleteCurriculum(
        curriculum.id
      );

      setMessage(
        "Curriculum deleted successfully."
      );

      setSelectedCurriculum(null);
      setCurriculumCourses([]);

      await selectProgram(
        selectedProgram
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Curriculum Course
  |--------------------------------------------------------------------------
  */

  async function handleAddCurriculumCourse(
    event
  ) {
    event.preventDefault();

    if (!selectedCurriculum) {
      setError(
        "Select a curriculum first."
      );
      return;
    }

    if (!curriculumCourseForm.courseId) {
      setError(
        "Select a course."
      );
      return;
    }

    try {
      setSaving(true);
      clearMessages();

      await addCurriculumCourse(
        selectedCurriculum.id,
        {
          ...curriculumCourseForm,

          courseId: Number(
            curriculumCourseForm
              .courseId
          ),

          yearLevel: Number(
            curriculumCourseForm
              .yearLevel
          ),

          sequenceNo:
            curriculumCourseForm
              .sequenceNo === ""
              ? null
              : Number(
                  curriculumCourseForm
                    .sequenceNo
                ),
        }
      );

      setMessage(
        "Course added to curriculum successfully."
      );

      setCurriculumCourseForm({
        ...emptyCurriculumCourse,
      });

      await selectCurriculum(
        selectedCurriculum
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCurriculumCourse(
    item
  ) {
    const courseName =
      item.course?.courseCode ||
      item.course?.courseName ||
      "this course";

    const confirmed = window.confirm(
      `Remove ${courseName} from this curriculum?`
    );

    if (!confirmed) {
      return;
    }

    try {
      clearMessages();

      await deleteCurriculumCourse(
        item.id
      );

      setMessage(
        "Course removed from curriculum."
      );

      await selectCurriculum(
        selectedCurriculum
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function moveCurriculumCourse(
    item,
    direction
  ) {
    try {
      clearMessages();

      const newYear =
        Math.max(
          1,
          Math.min(
            10,
            Number(
              item.yearLevel
            ) +
              direction
          )
        );

      await updateCurriculumCourse(
        item.id,
        {
          yearLevel: newYear,
        }
      );

      setMessage(
        "Course year level updated."
      );

      await selectCurriculum(
        selectedCurriculum
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Group courses
  |--------------------------------------------------------------------------
  */

  const courseGroups = useMemo(() => {
    const groups = {};

    curriculumCourses.forEach(
      (item) => {
        const key =
          `Year ${item.yearLevel} - Semester ${item.semester}`;

        if (!groups[key]) {
          groups[key] = [];
        }

        groups[key].push(item);
      }
    );

    return groups;
  }, [curriculumCourses]);

  const totalCredits = useMemo(
    () =>
      curriculumCourses.reduce(
        (sum, item) =>
          sum +
          Number(
            item.course?.credits || 0
          ),
        0
      ),
    [curriculumCourses]
  );

  const requiredCredits = useMemo(
    () =>
      curriculumCourses.reduce(
        (sum, item) =>
          sum +
          (item.isRequired
            ? Number(
                item.course
                  ?.credits || 0
              )
            : 0),
        0
      ),
    [curriculumCourses]
  );

  /*
  |--------------------------------------------------------------------------
  | Loading
  |--------------------------------------------------------------------------
  */

  if (loading) {
    return (
      <div
        style={{
          padding: "40px",
          textAlign: "center",
        }}
      >
        Loading academic structure...
      </div>
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Main UI
  |--------------------------------------------------------------------------
  */

  return (
    <div
      style={{
        padding: "30px",

        maxWidth: "1600px",

        margin: "0 auto",

        background:
          "#f8fafc",

        minHeight:
          "100vh",
      }}
    >
      {/* Header */}

      <div
        style={{
          marginBottom: "25px",
        }}
      >
        <h1
          style={{
            marginBottom: "5px",
          }}
        >
          Academic Structure
        </h1>

        <p
          style={{
            margin: 0,

            color: "#64748b",
          }}
        >
          Manage College →
          Department → Program →
          Curriculum → Courses
        </p>
      </div>

      {/* Messages */}

      {error && (
        <div
          style={{
            padding: "14px",

            marginBottom: "15px",

            borderRadius: "8px",

            background:
              "#fee2e2",

            color:
              "#991b1b",

            border:
              "1px solid #fecaca",
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          style={{
            padding: "14px",

            marginBottom: "15px",

            borderRadius: "8px",

            background:
              "#dcfce7",

            color:
              "#166534",

            border:
              "1px solid #bbf7d0",
          }}
        >
          {message}
        </div>
      )}

      {/* Hierarchy */}

      <div
        style={{
          display: "grid",

          gridTemplateColumns:
            "repeat(4, minmax(220px, 1fr))",

          gap: "15px",
        }}
      >
        {/* =====================================================
            COLLEGES
        ====================================================== */}

        <section
          style={{
            background: "#ffffff",

            border:
              "1px solid #e2e8f0",

            borderRadius: "12px",

            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "18px",

              borderBottom:
                "1px solid #e2e8f0",

              background:
                "#f8fafc",
            }}
          >
            <h2
              style={{
                margin: 0,

                fontSize: "18px",
              }}
            >
              Colleges
            </h2>

            <small>
              {colleges.length} total
            </small>
          </div>

          <div
            style={{
              padding: "12px",
            }}
          >
            {colleges.map(
              (college) => (
                <div
                  key={
                    college.id
                  }
                  onClick={() =>
                    selectCollege(
                      college
                    )
                  }
                  style={{
                    padding: "12px",

                    marginBottom:
                      "8px",

                    borderRadius:
                      "8px",

                    cursor:
                      "pointer",

                    border:
                      selectedCollege?.id ===
                      college.id
                        ? "2px solid #2563eb"
                        : "1px solid #e2e8f0",

                    background:
                      selectedCollege?.id ===
                      college.id
                        ? "#eff6ff"
                        : "#ffffff",
                  }}
                >
                  <strong>
                    {college.code}
                  </strong>

                  <div
                    style={{
                      marginTop:
                        "4px",
                    }}
                  >
                    {college.name}
                  </div>

                  {canManage && (
                    <div
                      style={{
                        marginTop:
                          "8px",
                      }}
                    >
                      <button
                        onClick={(
                          event
                        ) => {
                          event.stopPropagation();

                          startEditCollege(
                            college
                          );
                        }}
                      >
                        Edit
                      </button>

                      <button
                        onClick={(
                          event
                        ) => {
                          event.stopPropagation();

                          handleDeleteCollege(
                            college
                          );
                        }}
                        style={{
                          marginLeft:
                            "6px",
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            {colleges.length ===
              0 && (
              <p>
                No colleges found.
              </p>
            )}

            {canManage && (
              <form
                onSubmit={
                  handleCollegeSubmit
                }
                style={{
                  marginTop:
                    "15px",

                  borderTop:
                    "1px solid #e2e8f0",

                  paddingTop:
                    "15px",
                }}
              >
                <input
                  placeholder="College code"
                  value={
                    collegeForm.code
                  }
                  onChange={(e) =>
                    setCollegeForm({
                      ...collegeForm,

                      code:
                        e.target
                          .value
                          .toUpperCase(),
                    })
                  }
                  style={{
                    width:
                      "100%",

                    padding:
                      "8px",

                    marginBottom:
                      "7px",

                    boxSizing:
                      "border-box",
                  }}
                />

                <input
                  placeholder="College name"
                  value={
                    collegeForm.name
                  }
                  onChange={(e) =>
                    setCollegeForm({
                      ...collegeForm,

                      name:
                        e.target
                          .value,
                    })
                  }
                  style={{
                    width:
                      "100%",

                    padding:
                      "8px",

                    marginBottom:
                      "7px",

                    boxSizing:
                      "border-box",
                  }}
                />

                <input
                  placeholder="COLLEAGUE DEAN"
                  value={
                    collegeForm.deanName
                  }
                  onChange={(e) =>
                    setCollegeForm({
                      ...collegeForm,

                      deanName:
                        e.target
                          .value,
                    })
                  }
                  style={{
                    width:
                      "100%",

                    padding:
                      "8px",

                    marginBottom:
                      "7px",

                    boxSizing:
                      "border-box",
                  }}
                />

                <input
                  placeholder="Email"
                  type="email"
                  pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                  value={
                    collegeForm.email
                  }
                  onChange={(e) =>
                    setCollegeForm({
                      ...collegeForm,

                      email:
                        e.target
                          .value,
                    })
                  }
                  style={{
                    width:
                      "100%",

                    padding:
                      "8px",

                    marginBottom:
                      "7px",

                    boxSizing:
                      "border-box",
                  }}
                />

                <button
                  type="submit"
                  disabled={
                    saving
                  }
                >
                  {editingCollege
                    ? "Update College"
                    : "Add College"}
                </button>

                {editingCollege && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCollege(
                        null
                      );

                      setCollegeForm({
                        ...emptyCollege,
                      });
                    }}
                    style={{
                      marginLeft:
                        "6px",
                    }}
                  >
                    Cancel
                  </button>
                )}
              </form>
            )}
          </div>
        </section>

        {/* =====================================================
            DEPARTMENTS
        ====================================================== */}

        <section
          style={{
            background: "#ffffff",

            border:
              "1px solid #e2e8f0",

            borderRadius: "12px",

            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "18px",

              borderBottom:
                "1px solid #e2e8f0",

              background:
                "#f8fafc",
            }}
          >
            <h2
              style={{
                margin: 0,

                fontSize: "18px",
              }}
            >
              Departments
            </h2>

            <small>
              {departments.length}{" "}
              under selected
              college
            </small>
          </div>

          <div
            style={{
              padding: "12px",
            }}
          >
            {!selectedCollege && (
              <p>
                Select a college.
              </p>
            )}

            {departments.map(
              (department) => (
                <div
                  key={
                    department.id
                  }
                  onClick={() =>
                    selectDepartment(
                      department
                    )
                  }
                  style={{
                    padding: "12px",

                    marginBottom:
                      "8px",

                    borderRadius:
                      "8px",

                    cursor:
                      "pointer",

                    border:
                      selectedDepartment?.id ===
                      department.id
                        ? "2px solid #2563eb"
                        : "1px solid #e2e8f0",

                    background:
                      selectedDepartment?.id ===
                      department.id
                        ? "#eff6ff"
                        : "#ffffff",
                  }}
                >
                  <strong>
                    {department.code}
                  </strong>

                  <small style={{ display: "block", color: "#64748b" }}>
                    {Number(department.durationYears || 4)} year{Number(department.durationYears || 4) === 1 ? "" : "s"}
                  </small>

                  <div
                    style={{
                      marginTop:
                        "4px",
                    }}
                  >
                    {
                      department.name
                    }
                  </div>

                  {department.program && (
                    <small style={{ display: "block", marginTop: "4px", color: "#2563eb" }}>
                      Program: {department.program}
                    </small>
                  )}
                  {canManage && (
                    <div
                      style={{
                        marginTop:
                          "8px",
                      }}
                    >
                      <button
                        onClick={(
                          event
                        ) => {
                          event.stopPropagation();

                          startEditDepartment(
                            department
                          );
                        }}
                      >
                        Edit
                      </button>

                      <button
                        onClick={(
                          event
                        ) => {
                          event.stopPropagation();

                          handleDeleteDepartment(
                            department
                          );
                        }}
                        style={{
                          marginLeft:
                            "6px",
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            {canManage &&
              selectedCollege && (
                <form
                  onSubmit={
                    handleDepartmentSubmit
                  }
                  style={{
                    marginTop:
                      "15px",

                    borderTop:
                      "1px solid #e2e8f0",

                    paddingTop:
                      "15px",
                  }}
                >
                  <input
                    placeholder="Department code"
                    value={
                      departmentForm.code
                    }
                    onChange={(e) =>
                      setDepartmentForm(
                        {
                          ...departmentForm,

                          code:
                            e.target
                              .value
                              .toUpperCase(),
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <label style={{ display: "block", margin: "4px 0", fontSize: 12, color: "#475569" }}>
                    Maximum year levels / program duration
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    step="1"
                    required
                    value={departmentForm.durationYears}
                    onChange={(e) => setDepartmentForm({
                      ...departmentForm,
                      durationYears: e.target.value,
                    })}
                    style={{
                      width: "100%",
                      padding: "8px",
                      marginBottom: "7px",
                      boxSizing: "border-box",
                    }}
                  />
                  <input
                    placeholder="Department name"
                    value={
                      departmentForm.name
                    }
                    onChange={(e) =>
                      setDepartmentForm(
                        {
                          ...departmentForm,

                          name:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <input
                    placeholder="Program"
                    value={departmentForm.program}
                    onChange={(e) => setDepartmentForm({ ...departmentForm, program: e.target.value })}
                    style={{ width: "100%", padding: "8px", marginBottom: "7px", boxSizing: "border-box" }}
                  />
                  <button
                    type="submit"
                    disabled={
                      saving
                    }
                  >
                    {editingDepartment
                      ? "Update Department"
                      : "Add Department"}
                  </button>

                  {editingDepartment && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDepartment(
                          null
                        );

                        setDepartmentForm({
                          ...emptyDepartment,
                        });
                      }}
                      style={{
                        marginLeft:
                          "6px",
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </form>
              )}
          </div>
        </section>

        {/* =====================================================
            PROGRAMS
        ====================================================== */}

        <section
          style={{
            background: "#ffffff",

            border:
              "1px solid #e2e8f0",

            borderRadius: "12px",

            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "18px",

              borderBottom:
                "1px solid #e2e8f0",

              background:
                "#f8fafc",
            }}
          >
            <h2
              style={{
                margin: 0,

                fontSize: "18px",
              }}
            >
              Programs
            </h2>

            <small>
              {programs.length}{" "}
              under selected
              department
            </small>
          </div>

          <div
            style={{
              padding: "12px",
            }}
          >
            {!selectedDepartment && (
              <p>
                Select a department.
              </p>
            )}

            {programs.map(
              (program) => (
                <div
                  key={
                    program.id
                  }
                  onClick={() =>
                    selectProgram(
                      program
                    )
                  }
                  style={{
                    padding: "12px",

                    marginBottom:
                      "8px",

                    borderRadius:
                      "8px",

                    cursor:
                      "pointer",

                    border:
                      selectedProgram?.id ===
                      program.id
                        ? "2px solid #2563eb"
                        : "1px solid #e2e8f0",

                    background:
                      selectedProgram?.id ===
                      program.id
                        ? "#eff6ff"
                        : "#ffffff",
                  }}
                >
                  <strong>
                    {program.code}
                  </strong>

                  <div
                    style={{
                      marginTop:
                        "4px",
                    }}
                  >
                    {program.name}
                  </div>

                  <small>
                    {
                      program.degreeLevel
                    }{" "}
                    ·{" "}
                    {
                      program.durationYears
                    }{" "}
                    years
                  </small>

                  {canManage && (
                    <div
                      style={{
                        marginTop:
                          "8px",
                      }}
                    >
                      <button
                        onClick={(
                          event
                        ) => {
                          event.stopPropagation();

                          startEditProgram(
                            program
                          );
                        }}
                      >
                        Edit
                      </button>

                      <button
                        onClick={(
                          event
                        ) => {
                          event.stopPropagation();

                          handleDeleteProgram(
                            program
                          );
                        }}
                        style={{
                          marginLeft:
                            "6px",
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            {canManage &&
              selectedDepartment && (
                <form
                  onSubmit={
                    handleProgramSubmit
                  }
                  style={{
                    marginTop:
                      "15px",

                    borderTop:
                      "1px solid #e2e8f0",

                    paddingTop:
                      "15px",
                  }}
                >
                  <input
                    placeholder="Program code"
                    value={
                      programForm.code
                    }
                    onChange={(e) =>
                      setProgramForm(
                        {
                          ...programForm,

                          code:
                            e.target
                              .value
                              .toUpperCase(),
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <input
                    placeholder="Program name"
                    value={
                      programForm.name
                    }
                    onChange={(e) =>
                      setProgramForm(
                        {
                          ...programForm,

                          name:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <select
                    value={
                      programForm
                        .degreeLevel
                    }
                    onChange={(e) =>
                      setProgramForm(
                        {
                          ...programForm,

                          degreeLevel:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",
                    }}
                  >
                    <option value="DIPLOMA">
                      Diploma
                    </option>

                    <option value="BACHELOR">
                      Bachelor
                    </option>

                    <option value="MASTER">
                      Master
                    </option>

                    <option value="PHD">
                      PhD
                    </option>
                  </select>

                  <input
                    type="number"
                    min="1"
                    value={
                      programForm
                        .durationYears
                    }
                    max={Number(selectedDepartment?.durationYears || 4)}
                    onChange={(e) =>
                      setProgramForm(
                        {
                          ...programForm,

                          durationYears:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <button
                    type="submit"
                    disabled={
                      saving
                    }
                  >
                    {editingProgram
                      ? "Update Program"
                      : "Add Program"}
                  </button>

                  {editingProgram && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProgram(
                          null
                        );

                        setProgramForm({
                          ...emptyProgram,
                        });
                      }}
                      style={{
                        marginLeft:
                          "6px",
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </form>
              )}
          </div>
        </section>

        {/* =====================================================
            CURRICULA
        ====================================================== */}

        <section
          style={{
            background: "#ffffff",

            border:
              "1px solid #e2e8f0",

            borderRadius: "12px",

            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "18px",

              borderBottom:
                "1px solid #e2e8f0",

              background:
                "#f8fafc",
            }}
          >
            <h2
              style={{
                margin: 0,

                fontSize: "18px",
              }}
            >
              Curricula
            </h2>

            <small>
              {curricula.length}{" "}
              under selected
              program
            </small>
          </div>

          <div
            style={{
              padding: "12px",
            }}
          >
            {!selectedProgram && (
              <p>
                Select a program.
              </p>
            )}

            {curricula.map(
              (curriculum) => (
                <div
                  key={
                    curriculum.id
                  }
                  onClick={() =>
                    selectCurriculum(
                      curriculum
                    )
                  }
                  style={{
                    padding: "12px",

                    marginBottom:
                      "8px",

                    borderRadius:
                      "8px",

                    cursor:
                      "pointer",

                    border:
                      selectedCurriculum?.id ===
                      curriculum.id
                        ? "2px solid #2563eb"
                        : "1px solid #e2e8f0",

                    background:
                      selectedCurriculum?.id ===
                      curriculum.id
                        ? "#eff6ff"
                        : "#ffffff",
                  }}
                >
                  <strong>
                    {curriculum.name}
                  </strong>

                  <div>
                    Version{" "}
                    {
                      curriculum.version
                    }
                  </div>

                  <small>
                    {
                      curriculum.effectiveYear
                    }{" "}
                    ·{" "}
                    {
                      curriculum.status
                    }
                  </small>

                  {canManage && (
                    <div
                      style={{
                        marginTop:
                          "8px",
                      }}
                    >
                      <button
                        onClick={(
                          event
                        ) => {
                          event.stopPropagation();

                          startEditCurriculum(
                            curriculum
                          );
                        }}
                      >
                        Edit
                      </button>

                      <button
                        onClick={(
                          event
                        ) => {
                          event.stopPropagation();

                          handleDeleteCurriculum(
                            curriculum
                          );
                        }}
                        style={{
                          marginLeft:
                            "6px",
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            {canManage &&
              selectedProgram && (
                <form
                  onSubmit={
                    handleCurriculumSubmit
                  }
                  style={{
                    marginTop:
                      "15px",

                    borderTop:
                      "1px solid #e2e8f0",

                    paddingTop:
                      "15px",
                  }}
                >
                  <input
                    placeholder="Curriculum name"
                    value={
                      curriculumForm.name
                    }
                    onChange={(e) =>
                      setCurriculumForm(
                        {
                          ...curriculumForm,

                          name:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <input
                    placeholder="Version"
                    value={
                      curriculumForm.version
                    }
                    onChange={(e) =>
                      setCurriculumForm(
                        {
                          ...curriculumForm,

                          version:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <input
                    type="number"
                    min="2000"
                    max="3000"
                    placeholder="Effective year"
                    value={
                      curriculumForm.effectiveYear
                    }
                    onChange={(e) =>
                      setCurriculumForm(
                        {
                          ...curriculumForm,

                          effectiveYear:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <input
                    type="number"
                    min="0"
                    placeholder="Minimum graduation credits"
                    value={
                      curriculumForm
                        .minimumGraduationCredits
                    }
                    onChange={(e) =>
                      setCurriculumForm(
                        {
                          ...curriculumForm,

                          minimumGraduationCredits:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",

                      boxSizing:
                        "border-box",
                    }}
                  />

                  <select
                    value={
                      curriculumForm.status
                    }
                    onChange={(e) =>
                      setCurriculumForm(
                        {
                          ...curriculumForm,

                          status:
                            e.target
                              .value,
                        }
                      )
                    }
                    style={{
                      width:
                        "100%",

                      padding:
                        "8px",

                      marginBottom:
                        "7px",
                    }}
                  >
                    <option value="DRAFT">
                      Draft
                    </option>

                    <option value="ACTIVE">
                      Active
                    </option>

                    <option value="ARCHIVED">
                      Archived
                    </option>
                  </select>

                  <button
                    type="submit"
                    disabled={
                      saving
                    }
                  >
                    {editingCurriculum
                      ? "Update Curriculum"
                      : "Add Curriculum"}
                  </button>

                  {editingCurriculum && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCurriculum(
                          null
                        );

                        setCurriculumForm({
                          ...emptyCurriculum,
                        });
                      }}
                      style={{
                        marginLeft:
                          "6px",
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </form>
              )}
          </div>
        </section>
      </div>

      {/* =======================================================
          CURRICULUM COURSE DETAILS
      ======================================================== */}

      {selectedCurriculum && (
        <section
          style={{
            marginTop: "20px",

            background: "#ffffff",

            border:
              "1px solid #e2e8f0",

            borderRadius: "12px",

            padding: "20px",
          }}
        >
          <div
            style={{
              display: "flex",

              justifyContent:
                "space-between",

              alignItems:
                "center",

              gap: "20px",

              flexWrap:
                "wrap",
            }}
          >
            <div>
              <h2
                style={{
                  margin:
                    "0 0 5px 0",
                }}
              >
                {
                  selectedCurriculum.name
                }
              </h2>

              <p
                style={{
                  margin: 0,

                  color:
                    "#64748b",
                }}
              >
                Version{" "}
                {
                  selectedCurriculum.version
                }{" "}
                ·{" "}
                {
                  selectedCurriculum.effectiveYear
                }
              </p>
            </div>

            <div
              style={{
                display: "flex",

                gap: "15px",

                flexWrap:
                  "wrap",
              }}
            >
              <div>
                <strong>
                  Total Credits
                </strong>

                <div>
                  {
                    totalCredits
                  }
                </div>
              </div>

              <div>
                <strong>
                  Required Credits
                </strong>

                <div>
                  {
                    requiredCredits
                  }
                </div>
              </div>

              <div>
                <strong>
                  Courses
                </strong>

                <div>
                  {
                    curriculumCourses.length
                  }
                </div>
              </div>
            </div>
          </div>

          {/* Add curriculum course */}

          {canManage && (
            <form
              onSubmit={
                handleAddCurriculumCourse
              }
              style={{
                marginTop: "20px",

                padding: "18px",

                background:
                  "#f8fafc",

                borderRadius:
                  "10px",
              }}
            >
              <h3>
                Add Course to Curriculum
              </h3>

              <div
                style={{
                  display: "grid",

                  gridTemplateColumns:
                    "2fr 1fr 1fr 1.5fr 1fr",

                  gap: "10px",

                  alignItems:
                    "center",
                }}
              >
                <select
                  value={
                    curriculumCourseForm.courseId
                  }
                  onChange={(e) =>
                    setCurriculumCourseForm(
                      {
                        ...curriculumCourseForm,

                        courseId:
                          e.target
                            .value,
                      }
                    )
                  }
                >
                  <option value="">
                    Select course
                  </option>

                  {availableCourses.map(
                    (course) => (
                      <option
                        key={
                          course.id
                        }
                        value={
                          course.id
                        }
                      >
                        {
                          course.courseCode
                        }{" "}
                        -{" "}
                        {
                          course.courseName ||
                          course.title ||
                          course.name
                        }
                      </option>
                    )
                  )}
                </select>

                <select
                  value={
                    curriculumCourseForm.yearLevel
                  }
                  onChange={(e) =>
                    setCurriculumCourseForm(
                      {
                        ...curriculumCourseForm,

                        yearLevel:
                          Number(
                            e.target
                              .value
                          ),
                      }
                    )
                  }
                >
                  {[1, 2, 3, 4, 5, 6].map(
                    (year) => (
                      <option
                        key={
                          year
                        }
                        value={
                          year
                        }
                      >
                        Year{" "}
                        {year}
                      </option>
                    )
                  )}
                </select>

                <select
                  value={
                    curriculumCourseForm.semester
                  }
                  onChange={(e) =>
                    setCurriculumCourseForm(
                      {
                        ...curriculumCourseForm,

                        semester:
                          e.target
                            .value,
                      }
                    )
                  }
                >
                  <option value="I">
                    Semester I
                  </option>

                  <option value="II">
                    Semester II
                  </option>
                </select>

                <select
                  value={
                    curriculumCourseForm.courseCategory
                  }
                  onChange={(e) =>
                    setCurriculumCourseForm(
                      {
                        ...curriculumCourseForm,

                        courseCategory:
                          e.target
                            .value,
                      }
                    )
                  }
                >
                  <option value="CORE">
                    Core
                  </option>

                  <option value="MAJOR">
                    Major
                  </option>

                  <option value="MINOR">
                    Minor
                  </option>

                  <option value="GENERAL">
                    General
                  </option>

                  <option value="ELECTIVE">
                    Elective
                  </option>

                  <option value="SUPPORTING">
                    Supporting
                  </option>
                </select>

                <label>
                  <input
                    type="checkbox"
                    checked={
                      curriculumCourseForm
                        .isRequired
                    }
                    onChange={(e) =>
                      setCurriculumCourseForm(
                        {
                          ...curriculumCourseForm,

                          isRequired:
                            e.target
                              .checked,
                        }
                      )
                    }
                  />{" "}
                  Required
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                style={{
                  marginTop: "12px",
                }}
              >
                Add Course
              </button>
            </form>
          )}

          {/* Course groups */}

          <div
            style={{
              marginTop: "25px",
            }}
          >
            {Object.entries(
              courseGroups
            ).map(
              ([
                group,
                items,
              ]) => (
                <div
                  key={group}
                  style={{
                    marginBottom:
                      "25px",
                  }}
                >
                  <h3>
                    {group}
                  </h3>

                  <div
                    style={{
                      overflowX:
                        "auto",
                    }}
                  >
                    <table
                      style={{
                        width:
                          "100%",

                        borderCollapse:
                          "collapse",
                      }}
                    >
                      <thead>
                        <tr>
                          <th
                            style={{
                              padding:
                                "10px",

                              textAlign:
                                "left",

                              borderBottom:
                                "1px solid #e2e8f0",
                            }}
                          >
                            Course
                          </th>

                          <th
                            style={{
                              padding:
                                "10px",

                              textAlign:
                                "left",

                              borderBottom:
                                "1px solid #e2e8f0",
                            }}
                          >
                            Credits
                          </th>

                          <th
                            style={{
                              padding:
                                "10px",

                              textAlign:
                                "left",

                              borderBottom:
                                "1px solid #e2e8f0",
                            }}
                          >
                            Category
                          </th>

                          <th
                            style={{
                              padding:
                                "10px",

                              textAlign:
                                "left",

                              borderBottom:
                                "1px solid #e2e8f0",
                            }}
                          >
                            Required
                          </th>

                          {canManage && (
                            <th
                              style={{
                                padding:
                                  "10px",

                                textAlign:
                                  "left",

                                borderBottom:
                                  "1px solid #e2e8f0",
                              }}
                            >
                              Actions
                            </th>
                          )}
                        </tr>
                      </thead>

                      <tbody>
                        {items.map(
                          (
                            item
                          ) => (
                            <tr
                              key={
                                item.id
                              }
                            >
                              <td
                                style={{
                                  padding:
                                    "10px",

                                  borderBottom:
                                    "1px solid #f1f5f9",
                                }}
                              >
                                <strong>
                                  {
                                    item
                                      .course
                                      ?.courseCode
                                  }
                                </strong>

                                <div>
                                  {
                                    item
                                      .course
                                      ?.courseName ||
                                    item
                                      .course
                                      ?.title ||
                                    item
                                      .course
                                      ?.name
                                  }
                                </div>
                              </td>

                              <td
                                style={{
                                  padding:
                                    "10px",

                                  borderBottom:
                                    "1px solid #f1f5f9",
                                }}
                              >
                                {
                                  item
                                    .course
                                    ?.credits
                                }
                              </td>

                              <td
                                style={{
                                  padding:
                                    "10px",

                                  borderBottom:
                                    "1px solid #f1f5f9",
                                }}
                              >
                                {
                                  item.courseCategory
                                }
                              </td>

                              <td
                                style={{
                                  padding:
                                    "10px",

                                  borderBottom:
                                    "1px solid #f1f5f9",
                                }}
                              >
                                {item.isRequired
                                  ? "Yes"
                                  : "No"}
                              </td>

                              {canManage && (
                                <td
                                  style={{
                                    padding:
                                      "10px",

                                    borderBottom:
                                      "1px solid #f1f5f9",
                                  }}
                                >
                                  <button
                                    onClick={() =>
                                      moveCurriculumCourse(
                                        item,
                                        -1
                                      )
                                    }
                                  >
                                    ↑
                                  </button>

                                  <button
                                    onClick={() =>
                                      moveCurriculumCourse(
                                        item,
                                        1
                                      )
                                    }
                                    style={{
                                      marginLeft:
                                        "4px",
                                    }}
                                  >
                                    ↓
                                  </button>

                                  <button
                                    onClick={() =>
                                      handleDeleteCurriculumCourse(
                                        item
                                      )
                                    }
                                    style={{
                                      marginLeft:
                                        "8px",
                                    }}
                                  >
                                    Remove
                                  </button>
                                </td>
                              )}
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            )}

            {curriculumCourses.length ===
              0 && (
              <p
                style={{
                  color:
                    "#64748b",
                }}
              >
                No courses have
                been added to this
                curriculum yet.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default AcademicStructure;
