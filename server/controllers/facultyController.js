const { Op } = require("sequelize");
const { User, Department, Course, CourseSection, AcademicTerm } = require("../models");

function normalizeRole(role) {
  return String(role || "").trim().toUpperCase();
}

function buildDepartmentScope(req) {
  const role = normalizeRole(req.user.role);

  if (role === "ADMIN" || role === "REGISTRAR") {
    return {};
  }

  if (role === "DEPARTMENT_HEAD" || role === "LECTURE") {
    if (!req.user.departmentId) {
      return { departmentId: -1 };
    }
    return { departmentId: req.user.departmentId };
  }

  return { departmentId: -1 };
}

async function getFaculty(req, res) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    const where = {
      role: "LECTURE",
      ...buildDepartmentScope(req),
    };

    if (req.query.status) {
      const status = String(req.query.status).trim().toLowerCase();
      if (status === "active") where.isActive = true;
      else if (status === "inactive" || status === "on_leave") where.isActive = false;
    }

    if (req.query.rank) {
      where.academicRank = String(req.query.rank).trim();
    }

    if (req.query.departmentId) {
      const deptId = Number(req.query.departmentId);
      if (Number.isInteger(deptId)) where.departmentId = deptId;
    }

    if (req.query.search && String(req.query.search).trim()) {
      const search = String(req.query.search).trim().slice(0, 100);
      where[Op.or] = [
        { firstName: { [Op.iLike]: `%${search}%` } },
        { middleName: { [Op.iLike]: `%${search}%` } },
        { lastName: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
        { staffId: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const result = await User.findAndCountAll({
      where,
      attributes: { exclude: ["password"] },
      include: [
        {
          model: Department,
          as: "department",
          attributes: ["id", "name", "code"],
          required: false,
        },
      ],
      limit,
      offset,
      order: [["lastName", "ASC"], ["firstName", "ASC"]],
      distinct: true,
    });

    return res.status(200).json({
      data: result.rows,
      pagination: {
        page,
        limit,
        total: result.count,
        totalPages: Math.ceil(result.count / limit),
      },
    });
  } catch (error) {
    console.error("getFaculty error:", error);
    return res.status(500).json({ message: "Failed to load faculty." });
  }
}

async function getFacultyById(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: "Invalid faculty ID." });
    }

    const where = {
      id,
      role: "LECTURE",
      ...buildDepartmentScope(req),
    };

    const faculty = await User.findOne({
      where,
      attributes: { exclude: ["password"] },
      include: [
        {
          model: Department,
          as: "department",
          attributes: ["id", "name", "code"],
          required: false,
        },
      ],
    });

    if (!faculty) {
      return res.status(404).json({ message: "Faculty member not found." });
    }

    return res.status(200).json({ data: faculty });
  } catch (error) {
    console.error("getFacultyById error:", error);
    return res.status(500).json({ message: "Failed to load faculty member." });
  }
}

async function getFacultyAssignments(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: "Invalid faculty ID." });
    }

    const scope = buildDepartmentScope(req);
    const where = {
      id,
      role: "LECTURE",
      ...scope,
    };

    const faculty = await User.findOne({
      where,
      attributes: ["id", "firstName", "middleName", "lastName", "email", "staffId", "departmentId"],
    });

    if (!faculty) {
      return res.status(404).json({ message: "Faculty member not found." });
    }

    const courseScope = scope.departmentId ? { departmentId: scope.departmentId } : {};
    const [sections, directlyAssignedCourses] = await Promise.all([
      CourseSection.findAll({
        where: { facultyId: id },
        attributes: ["id", "courseId", "academicTermId", "sectionCode", "status"],
        include: [
          {
            model: Course,
            as: "course",
            required: true,
            where: courseScope,
            attributes: ["id", "courseCode", "courseName", "creditHours", "credits"],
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
        where: { facultyId: id, ...courseScope },
        attributes: ["id", "courseCode", "courseName", "creditHours", "credits"],
        order: [["courseCode", "ASC"]],
      }),
    ]);

    const rows = sections.map((section) => ({
      id: Number(section.course?.id || section.courseId),
      sectionId: Number(section.id),
      courseCode: section.course?.courseCode || "",
      courseName: section.course?.courseName || "",
      creditHours: section.course?.creditHours ?? section.course?.credits ?? null,
      semester: section.academicTerm?.semester || "",
      academicYear: section.academicTerm?.academicYear || "",
      sectionCode: section.sectionCode || "",
      status: section.status || "",
      assignmentType: "Section-level",
    }));
    const sectionCourseIds = new Set(rows.map((row) => row.id));
    for (const course of directlyAssignedCourses) {
      const courseId = Number(course.id);
      const existingSectionRows = rows.filter((row) => row.id === courseId);
      if (existingSectionRows.length) {
        existingSectionRows.forEach((row) => {
          row.assignmentType = "Course and section";
        });
      } else if (!sectionCourseIds.has(courseId)) {
        rows.push({
          id: courseId,
          sectionId: null,
          courseCode: course.courseCode || "",
          courseName: course.courseName || "",
          creditHours: course.creditHours ?? course.credits ?? null,
          semester: "",
          academicYear: "",
          sectionCode: "",
          status: "",
          assignmentType: "Course-level",
        });
      }
    }
    rows.sort((left, right) =>
      String(left.courseCode || "").localeCompare(String(right.courseCode || "")) ||
      String(left.academicYear || "").localeCompare(String(right.academicYear || "")) ||
      String(left.semester || "").localeCompare(String(right.semester || "")) ||
      String(left.sectionCode || "").localeCompare(String(right.sectionCode || ""))
    );

    return res.status(200).json({ faculty, data: rows });
  } catch (error) {
    console.error("getFacultyAssignments error:", error);
    return res.status(500).json({ message: "Failed to load assignments." });
  }
}

module.exports = {
  getFaculty,
  getFacultyById,
  getFacultyAssignments,
};
