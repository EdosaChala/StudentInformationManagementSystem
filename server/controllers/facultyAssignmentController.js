const { Op } = require("sequelize");

const CourseSection = require("../models/CourseSection");
const Course = require("../models/Course");
const User = require("../models/User");
const AcademicTerm = require("../models/AcademicTerm");
const Department = require("../models/Department");

/* =========================================================
   HELPERS
========================================================= */

function normalizeRole(role) {
  return String(role || "").trim().toUpperCase();
}

function getDepartmentScope(req) {
  const role = normalizeRole(req.user.role);

  if (role === "ADMIN" || role === "REGISTRAR") {
    return { all: true, departmentId: null };
  }

  if (role === "DEPARTMENT_HEAD") {
    return {
      all: false,
      departmentId: req.user.departmentId || null,
    };
  }

  if (role === "LECTURE") {
    return {
      all: false,
      departmentId: req.user.departmentId || null,
    };
  }

  return { all: false, departmentId: null, denied: true };
}

async function assignFacultyToDepartment(req, res) {
  try {
    if (!["ADMIN", "REGISTRAR"].includes(normalizeRole(req.user.role))) {
      return res.status(403).json({ message: "Only Admin and Registrar can assign faculty to departments." });
    }

    const facultyId = Number(req.params.id);
    const departmentId = Number(req.body.departmentId);
    if (!Number.isInteger(facultyId) || facultyId <= 0) {
      return res.status(400).json({ message: "Invalid faculty ID." });
    }
    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      return res.status(400).json({ message: "Choose a valid department." });
    }

    const [faculty, department] = await Promise.all([
      User.findOne({ where: { id: facultyId, role: "LECTURE" } }),
      Department.findByPk(departmentId),
    ]);

    if (!faculty) {
      return res.status(404).json({ message: "Faculty member not found." });
    }
    if (!department) {
      return res.status(404).json({ message: "Department not found." });
    }
    if (department.status !== "ACTIVE") {
      return res.status(400).json({ message: "Faculty can only be assigned to an active department." });
    }

    faculty.departmentId = department.id;
    await faculty.save();

    return res.status(200).json({
      message: `${faculty.firstName} ${faculty.lastName} assigned to ${department.name}.`,
      faculty: {
        id: faculty.id,
        firstName: faculty.firstName,
        middleName: faculty.middleName,
        lastName: faculty.lastName,
        email: faculty.email,
        staffId: faculty.staffId,
        academicRank: faculty.academicRank,
        isActive: faculty.isActive,
        departmentId: department.id,
        department: { id: department.id, code: department.code, name: department.name },
      },
    });
  } catch (error) {
    console.error("assignFacultyToDepartment error:", error);
    return res.status(500).json({ message: "Failed to update faculty department assignment." });
  }
}

/* =========================================================
   GET /api/faculty-assignments/sections
=========================================================
   List course sections visible to the caller.

   DEPT_HEAD sees only sections whose course belongs to
   the same department as the caller.

   ADMIN / REGISTRAR see all sections.
========================================================= */

async function listSections(req, res) {
  try {
    const scope = getDepartmentScope(req);

    if (scope.denied) {
      return res.status(403).json({
        message:
          "You do not have permission to view faculty assignments.",
      });
    }

    /* -----------------------------------------------------
       Load all courses (with departmentId) then filter
    ----------------------------------------------------- */

    const courseWhere = {};

    if (!scope.all) {
      if (!scope.departmentId) {
        return res.status(200).json({
          sections: [],
          faculty: [],
        });
      }

      courseWhere.departmentId = scope.departmentId;
    }

    const courses = await Course.findAll({
      where: courseWhere,
      attributes: [
        "id",
        "courseCode",
        "courseName",
        "departmentId",
      ],
    });

    const courseIds = courses.map((c) => c.id);

    if (courseIds.length === 0) {
      return res.status(200).json({
        sections: [],
        faculty: [],
      });
    }

    /* -----------------------------------------------------
       Section filters
    ----------------------------------------------------- */

    const sectionWhere = {
      courseId: { [Op.in]: courseIds },
    };

    if (req.query.academicTermId) {
      const termId = Number(req.query.academicTermId);

      if (Number.isInteger(termId)) {
        sectionWhere.academicTermId = termId;
      }
    }

    if (req.query.status) {
      const status = String(req.query.status)
        .trim()
        .toUpperCase();

      const allowed = [
        "DRAFT",
        "OPEN",
        "CLOSED",
        "CANCELLED",
        "COMPLETED",
      ];

      if (allowed.includes(status)) {
        sectionWhere.status = status;
      }
    }

    /* -----------------------------------------------------
       Fetch sections with course + term + faculty
    ----------------------------------------------------- */

    const sections = await CourseSection.findAll({
      where: sectionWhere,
      include: [
        {
          model: Course,
          as: "course",
          attributes: [
            "id",
            "courseCode",
            "courseName",
            "departmentId",
          ],
        },
        {
          model: AcademicTerm,
          as: "academicTerm",
          attributes: [
            "id",
            "academicYear",
            "semester",
          ],
          required: false,
        },
        {
          model: User,
          as: "faculty",
          attributes: [
            "id",
            "firstName",
            "middleName",
            "lastName",
            "email",
            "staffId",
            "academicRank",
            "departmentId",
          ],
          required: false,
        },
      ],
      order: [["sectionCode", "ASC"]],
    });

    /* -----------------------------------------------------
       Load faculty of the same department(s)
    ----------------------------------------------------- */

    const facultyWhere = {
      role: "LECTURE",
      isActive: true,
    };

    if (!scope.all && scope.departmentId) {
      facultyWhere.departmentId = scope.departmentId;
    }

    const faculty = await User.findAll({
      where: facultyWhere,
      attributes: [
        "id",
        "firstName",
        "middleName",
        "lastName",
        "email",
        "staffId",
        "academicRank",
        "departmentId",
      ],
      include: [
        {
          model: Department,
          as: "department",
          attributes: ["id", "name", "code"],
          required: false,
        },
      ],
      order: [
        ["lastName", "ASC"],
        ["firstName", "ASC"],
      ],
    });

    return res.status(200).json({
      sections,
      faculty,
    });
  } catch (error) {
    console.error("listSections error:", error);

    return res.status(500).json({
      message:
        "Failed to load faculty assignment data.",
    });
  }
}

/* =========================================================
   GET /api/faculty-assignments/mine
========================================================= */

async function listMyAssignments(req, res) {
  try {
    if (normalizeRole(req.user.role) !== "LECTURE") {
      return res.status(403).json({
        message: "Only faculty members can view their assigned courses.",
      });
    }

    const facultyId = Number(req.user.id);
    const departmentId = Number(req.user.departmentId);

    if (!Number.isInteger(facultyId) || !Number.isInteger(departmentId)) {
      return res.status(403).json({
        message: "Your faculty account is not assigned to a department.",
      });
    }

    const [sections, directlyAssignedCourses] = await Promise.all([
      CourseSection.findAll({
        where: { facultyId },
        attributes: [
          "id",
          "courseId",
          "academicTermId",
          "sectionCode",
          "status",
        ],
        include: [
          {
            model: Course,
            as: "course",
            required: true,
            where: { departmentId },
            attributes: ["id", "courseCode", "courseName", "departmentId", "creditHours", "credits", "semester", "academicYear"],
          },
          {
            model: AcademicTerm,
            as: "academicTerm",
            required: false,
            attributes: ["id", "academicYear", "semester"],
          },
        ],
        order: [["sectionCode", "ASC"]],
      }),
      Course.findAll({
        where: { facultyId, departmentId },
        attributes: ["id", "courseCode", "courseName", "departmentId", "creditHours", "credits", "semester", "academicYear"],
        order: [["courseCode", "ASC"]],
      }),
    ]);

    const departmentIds = [...new Set([
      ...directlyAssignedCourses.map((course) => Number(course.departmentId)),
      ...sections.map((section) => Number(section.course?.departmentId)),
    ].filter((id) => Number.isInteger(id) && id > 0))];
    const departmentRows = departmentIds.length
      ? await Department.findAll({
          where: { id: { [Op.in]: departmentIds } },
          attributes: ["id", "name"],
          raw: true,
        })
      : [];
    const departmentNames = new Map(departmentRows.map((department) => [Number(department.id), department.name]));
    const courseMap = new Map();
    const ensureCourse = (course) => {
      const id = Number(course.id);
      if (!courseMap.has(id)) {
        courseMap.set(id, {
          id,
          courseCode: course.courseCode,
          courseName: course.courseName,
          departmentId: course.departmentId,
          department: departmentNames.get(Number(course.departmentId)) || "",
          creditHours: course.creditHours ?? course.credits ?? 0,
          credits: course.credits ?? course.creditHours ?? 0,
          semester: course.semester || "",
          academicYear: course.academicYear || "",
          courseLevelAssigned: false,
          sections: [],
        });
      }
      return courseMap.get(id);
    };

    directlyAssignedCourses.forEach((course) => {
      ensureCourse(course).courseLevelAssigned = true;
    });

    sections.forEach((section) => {
      const course = ensureCourse(section.course);
      course.sections.push({
        id: section.id,
        sectionCode: section.sectionCode,
        status: section.status,
        academicTermId: section.academicTermId,
        academicTerm: section.academicTerm,
      });
    });

    const courses = Array.from(courseMap.values()).sort((a, b) =>
      String(a.courseCode || "").localeCompare(String(b.courseCode || ""))
    );

    return res.status(200).json({ courses, sections });
  } catch (error) {
    console.error("listMyAssignments error:", error);
    return res.status(500).json({
      message: "Failed to load your assigned courses.",
    });
  }
}

/* =========================================================
   PATCH /api/faculty-assignments/sections/:id/assign
========================================================= */

async function assignFaculty(req, res) {
  try {
    const scope = getDepartmentScope(req);

    if (scope.denied) {
      return res.status(403).json({
        message:
          "You do not have permission to assign faculty.",
      });
    }

    const sectionId = Number(req.params.id);
    const facultyId = Number(req.body.facultyId);

    if (!Number.isInteger(sectionId)) {
      return res.status(400).json({
        message: "Invalid section ID.",
      });
    }

    if (!Number.isInteger(facultyId)) {
      return res.status(400).json({
        message: "A valid facultyId is required.",
      });
    }

    /* -----------------------------------------------------
       Find the section
    ----------------------------------------------------- */

    const section = await CourseSection.findByPk(sectionId, {
      include: [
        {
          model: Course,
          as: "course",
          attributes: ["id", "departmentId"],
        },
      ],
    });

    if (!section) {
      return res.status(404).json({
        message: "Course section not found.",
      });
    }

    /* -----------------------------------------------------
       Department head scope check
    ----------------------------------------------------- */

    if (
      !scope.all &&
      scope.departmentId &&
      section.course.departmentId !== scope.departmentId
    ) {
      return res.status(403).json({
        message:
          "This section does not belong to your department.",
      });
    }

    /* -----------------------------------------------------
       Find faculty
    ----------------------------------------------------- */

    const faculty = await User.findOne({
      where: {
        id: facultyId,
        role: "LECTURE",
      },
    });

    if (!faculty) {
      return res.status(404).json({
        message: "Faculty member not found.",
      });
    }

    /* -----------------------------------------------------
       Department match check
    ----------------------------------------------------- */

    if (
      faculty.departmentId !==
      section.course.departmentId
    ) {
      return res.status(400).json({
        message:
          "The selected faculty member does not belong to the same department as this course.",
      });
    }

    /* -----------------------------------------------------
       Save
    ----------------------------------------------------- */

    section.facultyId = facultyId;
    await section.save();

    return res.status(200).json({
      message: "Faculty assigned successfully.",
      section,
    });
  } catch (error) {
    console.error("assignFaculty error:", error);

    return res.status(500).json({
      message: "Failed to assign faculty.",
    });
  }
}

/* =========================================================
   PATCH /api/faculty-assignments/sections/:id/unassign
========================================================= */

async function unassignFaculty(req, res) {
  try {
    const scope = getDepartmentScope(req);

    if (scope.denied) {
      return res.status(403).json({
        message:
          "You do not have permission to unassign faculty.",
      });
    }

    const sectionId = Number(req.params.id);

    if (!Number.isInteger(sectionId)) {
      return res.status(400).json({
        message: "Invalid section ID.",
      });
    }

    const section = await CourseSection.findByPk(sectionId, {
      include: [
        {
          model: Course,
          as: "course",
          attributes: ["id", "departmentId"],
        },
      ],
    });

    if (!section) {
      return res.status(404).json({
        message: "Course section not found.",
      });
    }

    if (
      !scope.all &&
      scope.departmentId &&
      section.course.departmentId !== scope.departmentId
    ) {
      return res.status(403).json({
        message:
          "This section does not belong to your department.",
      });
    }

    section.facultyId = null;
    await section.save();

    return res.status(200).json({
      message: "Faculty unassigned successfully.",
      section,
    });
  } catch (error) {
    console.error("unassignFaculty error:", error);

    return res.status(500).json({
      message: "Failed to unassign faculty.",
    });
  }
}

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
  listSections,
  listMyAssignments,
  assignFacultyToDepartment,
  assignFaculty,
  unassignFaculty,
};
