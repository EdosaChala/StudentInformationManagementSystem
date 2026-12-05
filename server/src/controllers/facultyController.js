const { Op } = require("sequelize");
const {
  Faculty,
  Course,
  FacultyCourse,
} = require("../models");

function departmentScope(req) {
  // Administrators can view all departments.
  if (req.user.role === "admin") return {};

  // Department heads are restricted to their own department.
  return { departmentId: req.user.departmentId };
}

exports.getFaculty = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 10)
    );
    const offset = (page - 1) * limit;

    const where = { ...departmentScope(req) };

    if (req.query.status) {
      const allowed = ["active", "inactive", "on_leave"];
      if (!allowed.includes(req.query.status)) {
        return res.status(422).json({
          message: "Invalid faculty status.",
        });
      }
      where.status = req.query.status;
    }

    if (req.query.rank) {
      where.academicRank = req.query.rank;
    }

    if (req.query.search?.trim()) {
      const search = req.query.search.trim().slice(0, 100);
      where[Op.or] = [
        { firstName: { [Op.iLike]: `%${search}%` } },
        { lastName: { [Op.iLike]: `%${search}%` } },
        { staffId: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const result = await Faculty.findAndCountAll({
      where,
      limit,
      offset,
      order: [["lastName", "ASC"], ["firstName", "ASC"]],
      distinct: true,
    });

    res.json({
      data: result.rows,
      pagination: {
        page,
        limit,
        total: result.count,
        totalPages: Math.ceil(result.count / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getFacultyById = async (req, res, next) => {
  try {
    const faculty = await Faculty.findOne({
      where: {
        id: req.params.id,
        ...departmentScope(req),
      },
      include: [
        {
          model: Course,
          as: "courses",
          through: {
            attributes: [
              "id",
              "semester",
              "academicYear",
              "section",
            ],
          },
          attributes: [
            "id",
            "courseCode",
            "title",
            "creditHours",
            "departmentId",
          ],
        },
      ],
    });

    if (!faculty) {
      return res.status(404).json({
        message: "Faculty member not found.",
      });
    }

    res.json({ data: faculty });
  } catch (error) {
    next(error);
  }
};

exports.getFacultyAssignments = async (req, res, next) => {
  try {
    const faculty = await Faculty.findOne({
      where: {
        id: req.params.id,
        ...departmentScope(req),
      },
      attributes: ["id", "staffId", "firstName", "lastName"],
    });

    if (!faculty) {
      return res.status(404).json({
        message: "Faculty member not found.",
      });
    }

    const assignments = await FacultyCourse.findAll({
      where: { facultyId: faculty.id },
      include: [
        {
          model: Course,
          as: "course",
          attributes: [
            "id",
            "courseCode",
            "title",
            "creditHours",
          ],
          required: true,
        },
      ],
      order: [
        ["academicYear", "DESC"],
        ["semester", "ASC"],
      ],
    });

    res.json({
      faculty,
      data: assignments,
    });
  } catch (error) {
    next(error);
  }
};