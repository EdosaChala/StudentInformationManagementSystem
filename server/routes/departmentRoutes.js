const express = require("express");
const router = express.Router();
const { Op } = require("sequelize");

const {
  authenticateToken
} = require("../middleware/authMiddleware");

const {
  authorizeRoles
} = require("../middleware/roleMiddleware");

const Department = require("../models/Department");
const Student = require("../models/Student");
const College = require("../models/College");
const User = require("../models/User");
const Program = require("../models/Program");
const { normalizeEthiopianContactPhone } = require("../utils/ethiopianValidation");

async function getColleagueCollegeId(req, res) {
  if (req.user?.role !== "COLLEAGUE_DEAN") return null;

  const account = await User.findByPk(Number(req.user.id), {
    attributes: ["id", "role", "collegeId", "isActive"],
  });
  if (!account || !account.isActive || account.role !== "COLLEAGUE_DEAN" || !account.collegeId) {
    res.status(403).json({ message: "Your COLLEAGUE DEAN account is inactive or is not linked to a college." });
    return false;
  }

  const college = await College.findByPk(account.collegeId, { attributes: ["id", "status"] });
  if (!college || college.status !== "ACTIVE") {
    res.status(403).json({ message: "Your college is not active." });
    return false;
  }

  return Number(account.collegeId);
}

function isGeneralDepartment(department) {
  return (
    String(department?.code || "").toUpperCase() === "GENERAL" ||
    String(department?.name || "").trim().toLowerCase() ===
      "general department"
  );
}

/*
|--------------------------------------------------------------------------
| GET ALL DEPARTMENTS
|--------------------------------------------------------------------------
|
| GET /api/departments
|
| Any authenticated user can list departments
| (needed for dropdowns in user creation, etc.).
|
| Query params (optional):
|   ?collegeId=1
|   ?status=ACTIVE
|
*/

router.get(
  "/",
  authenticateToken,
  async (req, res) => {
    try {
      const colleagueCollegeId = await getColleagueCollegeId(req, res);
      if (colleagueCollegeId === false) return;

      const where = {};

      if (colleagueCollegeId !== null) {
        // Colleague scope comes from the active database account, never the query string.
        where.collegeId = colleagueCollegeId;
      } else if (req.query.collegeId) {
        const collegeId = Number(req.query.collegeId);

        if (Number.isInteger(collegeId)) {
          where.collegeId = collegeId;
        }
      }

      if (req.query.status) {
        const status = String(req.query.status)
          .trim()
          .toUpperCase();

        if (["ACTIVE", "INACTIVE"].includes(status)) {
          where.status = status;
        }
      }

      const departments = await Department.findAll({
        where,
        include: [
          {
            model: User,
            as: "users",
            required: false,
            where: { role: "DEPARTMENT_HEAD" },
            attributes: ["id", "firstName", "lastName", "email", "isActive"],
          },
        ],
        order: [["name", "ASC"]],
      });

      const departmentRows = departments.map((department) => {
        const row = department.toJSON();
        const departmentHead = row.users?.[0] || null;
        delete row.users;
        return { ...row, departmentHead };
      });

      return res.status(200).json({
        departments: departmentRows,
        ...(colleagueCollegeId !== null ? { scope: "COLLEGE", collegeId: colleagueCollegeId } : {}),
      });
    } catch (error) {
      console.error("getDepartments error:", error);

      return res.status(500).json({
        message: "Failed to load departments."
      });
    }
  }
);

/*
|--------------------------------------------------------------------------
| GET DEPARTMENT BY ID
|--------------------------------------------------------------------------
*/

router.get(
  "/:id",
  authenticateToken,
  async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id)) {
        return res.status(400).json({
          message: "Invalid department ID."
        });
      }

      const colleagueCollegeId = await getColleagueCollegeId(req, res);
      if (colleagueCollegeId === false) return;

      const department = await Department.findOne({
        where: {
          id,
          ...(colleagueCollegeId !== null ? { collegeId: colleagueCollegeId } : {}),
        },
        include: [
          {
            model: College,
            as: "college",
            attributes: ["id", "name", "code"]
          },
          {
            model: User,
            as: "users",
            attributes: [
              "id",
              "firstName",
              "middleName",
              "lastName",
              "email",
              "role",
              "isActive"
            ]
          }
        ]
      });

      if (!department) {
        return res.status(404).json({
          message: "Department not found."
        });
      }

      return res.status(200).json({
        department
      });
    } catch (error) {
      console.error("getDepartment error:", error);

      return res.status(500).json({
        message: "Failed to load department."
      });
    }
  }
);

/*
|--------------------------------------------------------------------------
| CREATE DEPARTMENT
|--------------------------------------------------------------------------
|
| POST /api/departments
|
| ADMIN only.
|
| Body:
|   {
|     "name": "Software Engineering",
|     "code": "SE",
|     "collegeId": 1,
|     "description": "..." (optional),
||     "officeLocation": "..." (optional),
|     "phone": "..." (optional),
|     "email": "..." (optional)
|   }
|
*/

router.post(
  "/",
  authenticateToken,
  authorizeRoles("ADMIN", "REGISTRAR"),
  async (req, res) => {
    try {
      const {
        name,
        code,
        program,
        collegeId,
        description,
        officeLocation,
        phone,
        email,
        durationYears
      } = req.body;
      const normalizedOfficePhone = normalizeEthiopianContactPhone(phone);
      if (phone && !normalizedOfficePhone) {
        return res.status(400).json({ message: "Enter a valid Ethiopian mobile or office landline number." });
      }

      /* -----------------------------------------------------
         REQUIRED FIELDS
      ----------------------------------------------------- */

      if (!name || !String(name).trim()) {
        return res.status(400).json({
          message: "Department name is required."
        });
      }

      if (!code || !String(code).trim()) {
        return res.status(400).json({
          message: "Department code is required."
        });
      }

      if (
        collegeId === undefined ||
        collegeId === null ||
        collegeId === ""
      ) {
        return res.status(400).json({
          message: "College is required."
        });
      }

      const cleanName = String(name).trim();
      const cleanCode = String(code).trim().toUpperCase();
      const cleanProgram = program ? String(program).trim() : null;
      if (cleanProgram && cleanProgram.length > 200) {
        return res.status(400).json({ message: "Department program must be at most 200 characters." });
      }
      const cleanCollegeId = Number(collegeId);
      const cleanDurationYears = durationYears === undefined ? 4 : Number(durationYears);
      if (!Number.isInteger(cleanDurationYears) || cleanDurationYears < 1 || cleanDurationYears > 10) {
        return res.status(400).json({ message: "Department duration must be a whole number from 1 to 10 years." });
      }

      if (
        cleanCode === "GENERAL" ||
        cleanName.toLowerCase() === "general department"
      ) {
        return res.status(409).json({
          message:
            "General Department is managed automatically by SIMS.",
        });
      }

      if (!Number.isInteger(cleanCollegeId)) {
        return res.status(400).json({
          message: "Invalid college ID."
        });
      }

      /* -----------------------------------------------------
         VERIFY COLLEGE EXISTS
      ----------------------------------------------------- */

      const college = await College.findByPk(cleanCollegeId);

      if (!college) {
        return res.status(400).json({
          message: "The selected college does not exist."
        });
      }

      /* -----------------------------------------------------
         DUPLICATE CHECK (collegeId + code is unique)
      ----------------------------------------------------- */

      const existing = await Department.findOne({
        where: {
          collegeId: cleanCollegeId,
          code: cleanCode
        }
      });

      if (existing) {
        return res.status(409).json({
          message:
            "A department with this code already exists in the selected college."
        });
      }

      /* -----------------------------------------------------
         CREATE
      ----------------------------------------------------- */

      const department = await Department.create({
        name: cleanName,
        code: cleanCode,
        program: cleanProgram,
        collegeId: cleanCollegeId,
        durationYears: cleanDurationYears,
        description: description
          ? String(description).trim()
          : null,
        headName: null,
        officeLocation: officeLocation
          ? String(officeLocation).trim()
          : null,
        phone: normalizedOfficePhone || null,
        email: email
          ? String(email).trim().toLowerCase()
          : null,
        status: "ACTIVE"
      });

      return res.status(201).json({
        message: "Department created successfully.",
        department
      });
    } catch (error) {
      console.error("createDepartment error:", error);

      if (error.name === "SequelizeValidationError") {
        return res.status(400).json({
          message:
            error.errors?.[0]?.message ||
            "Invalid department data."
        });
      }

      if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
          message:
            error.errors?.[0]?.message ||
            "A department with the same unique value already exists."
        });
      }

      return res.status(500).json({
        message: "Failed to create department."
      });
    }
  }
);

/*
|--------------------------------------------------------------------------
| UPDATE DEPARTMENT
|--------------------------------------------------------------------------
|
| PUT /api/departments/:id
|
| ADMIN only.
|
*/

router.put(
  "/:id",
  authenticateToken,
  authorizeRoles("ADMIN", "REGISTRAR"),
  async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id)) {
        return res.status(400).json({
          message: "Invalid department ID."
        });
      }

      const department = await Department.findByPk(id);

      if (!department) {
        return res.status(404).json({
          message: "Department not found."
        });
      }

      if (isGeneralDepartment(department)) {
        return res.status(403).json({
          message:
            "General Department is a protected system department."
        });
      }

      const {
        name,
        code,
        program,
        collegeId,
        description,
        officeLocation,
        phone,
        email,
        status,
        durationYears
      } = req.body;
      const normalizedOfficePhone = phone === undefined
        ? department.phone
        : normalizeEthiopianContactPhone(phone);
      if (phone !== undefined && phone && !normalizedOfficePhone) {
        return res.status(400).json({ message: "Enter a valid Ethiopian mobile or office landline number." });
      }

      if (durationYears !== undefined) {
        const cleanDurationYears = Number(durationYears);
        if (!Number.isInteger(cleanDurationYears) || cleanDurationYears < 1 || cleanDurationYears > 10) {
          return res.status(400).json({ message: "Department duration must be a whole number from 1 to 10 years." });
        }
        const longerProgram = await Program.findOne({
          where: { departmentId: department.id },
          order: [["durationYears", "DESC"]],
        });
        if (longerProgram && Number(longerProgram.durationYears) > cleanDurationYears) {
          return res.status(409).json({
            message: `Cannot reduce this department to ${cleanDurationYears} years while program ${longerProgram.code} is ${longerProgram.durationYears} years long. Shorten that program first.`,
          });
        }
        department.durationYears = cleanDurationYears;
      }

      /* -----------------------------------------------------
         COLLEGE
      ----------------------------------------------------- */

      if (collegeId !== undefined) {
        const cleanCollegeId = Number(collegeId);

        if (!Number.isInteger(cleanCollegeId)) {
          return res.status(400).json({
            message: "Invalid college ID."
          });
        }

        const college = await College.findByPk(cleanCollegeId);

        if (!college) {
          return res.status(400).json({
            message: "The selected college does not exist."
          });
        }

        department.collegeId = cleanCollegeId;
      }

      /* -----------------------------------------------------
         CODE (with duplicate check)
      ----------------------------------------------------- */

      if (code !== undefined) {
        const cleanCode = String(code).trim().toUpperCase();

        if (!cleanCode) {
          return res.status(400).json({
            message: "Department code cannot be empty."
          });
        }

        const duplicate = await Department.findOne({
          where: {
            collegeId: department.collegeId,
            code: cleanCode,
            id: { [Op.ne]: department.id }
          }
        });

        if (duplicate) {
          return res.status(409).json({
            message:
              "Another department already uses this code in the selected college."
          });
        }

        department.code = cleanCode;
      }

      /* -----------------------------------------------------
         NAME
      ----------------------------------------------------- */

      if (name !== undefined) {
        const cleanName = String(name).trim();

        if (!cleanName) {
          return res.status(400).json({
            message: "Department name cannot be empty."
          });
        }

        department.name = cleanName;
      }

      if (program !== undefined) {
        const cleanProgram = program ? String(program).trim() : null;
        if (cleanProgram && cleanProgram.length > 200) {
          return res.status(400).json({ message: "Department program must be at most 200 characters." });
        }
        department.program = cleanProgram;
      }

      /* -----------------------------------------------------
         OPTIONAL TEXT FIELDS
      ----------------------------------------------------- */

      if (description !== undefined) {
        department.description = description
          ? String(description).trim()
          : null;
      }

      if (officeLocation !== undefined) {
        department.officeLocation = officeLocation
          ? String(officeLocation).trim()
          : null;
      }

      if (phone !== undefined) {
        department.phone = normalizedOfficePhone || null;
      }

      if (email !== undefined) {
        department.email = email
          ? String(email).trim().toLowerCase()
          : null;
      }

      /* -----------------------------------------------------
         STATUS
      ----------------------------------------------------- */

      if (status !== undefined) {
        const cleanStatus = String(status).trim().toUpperCase();

        if (!["ACTIVE", "INACTIVE"].includes(cleanStatus)) {
          return res.status(400).json({
            message: "Status must be ACTIVE or INACTIVE."
          });
        }

        department.status = cleanStatus;
      }

      await department.save();

      const assignedStudentUsers = await User.findAll({
        where: { departmentId: department.id },
        attributes: ["id"],
      });
      const assignedUserIds = assignedStudentUsers.map((user) => user.id);
      if (assignedUserIds.length) {
        await Student.update(
          { departmentProgram: department.program || null },
          { where: { userId: { [Op.in]: assignedUserIds } } }
        );
      }

      return res.status(200).json({
        message: "Department updated successfully.",
        department
      });
    } catch (error) {
      console.error("updateDepartment error:", error);

      if (error.name === "SequelizeValidationError") {
        return res.status(400).json({
          message:
            error.errors?.[0]?.message ||
            "Invalid department data."
        });
      }

      if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
          message:
            error.errors?.[0]?.message ||
            "A department with the same unique value already exists."
        });
      }

      return res.status(500).json({
        message: "Failed to update department."
      });
    }
  }
);

/*
|--------------------------------------------------------------------------
| DELETE DEPARTMENT
|--------------------------------------------------------------------------
|
| DELETE /api/departments/:id
|
| ADMIN only.
|
*/

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles("ADMIN"),
  async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id)) {
        return res.status(400).json({
          message: "Invalid department ID."
        });
      }

      const department = await Department.findByPk(id);

      if (!department) {
        return res.status(404).json({
          message: "Department not found."
        });
      }

      if (isGeneralDepartment(department)) {
        return res.status(403).json({
          message:
            "General Department is a protected system department."
        });
      }

      await department.destroy();

      return res.status(200).json({
        message: "Department deleted successfully."
      });
    } catch (error) {
      console.error("deleteDepartment error:", error);

      return res.status(500).json({
        message: "Failed to delete department."
      });
    }
  }
);

module.exports = router;
