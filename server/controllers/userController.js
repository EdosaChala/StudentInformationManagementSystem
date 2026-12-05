const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const sequelize = require("../config/database");
const User = require("../models/User");

const Student = require("../models/Student");
const FreshmanApplication = require("../models/FreshmanApplication");
const Department = require("../models/Department");
const Program = require("../models/Program");
const College = require("../models/College");
const { getFreshmanProgression } = require("../services/freshmanProgressionService");
const { normalizeEthiopianMobile } = require("../utils/ethiopianValidation");

const ALLOWED_ROLES = [
  "ADMIN",
  "REGISTRAR",
  "DEPARTMENT_HEAD",
  "LECTURE",
  "STUDENT",
  "COLLEAGUE_DEAN"
];
const profilePictureDirectory = path.join(__dirname, "..", "uploads", "profile-pictures");

function normalizeRole(role) {
  const normalized = String(role || "").trim().toUpperCase();
  return normalized === "COLLEAGUE" ? "COLLEAGUE_DEAN" : normalized;
}

async function uploadMyProfilePicture(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Choose an image to upload." });
    }
    const extensionByType = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
    };
    const extension = extensionByType[req.file.mimetype];
    if (!extension) {
      return res.status(400).json({ message: "Choose a JPG, PNG, or WebP image." });
    }
    await fs.promises.mkdir(profilePictureDirectory, { recursive: true });
    const prefix = `${Number(req.user.id)}-`;
    const existingFiles = await fs.promises.readdir(profilePictureDirectory);
    await Promise.all(existingFiles
      .filter((name) => name.startsWith(prefix))
      .map((name) => fs.promises.unlink(path.join(profilePictureDirectory, name))));
    const filename = `${prefix}${crypto.randomUUID()}${extension}`;
    await fs.promises.writeFile(path.join(profilePictureDirectory, filename), req.file.buffer, { flag: "wx" });
    return res.status(200).json({
      message: "Profile picture updated.",
      avatarUrl: `/api/users/avatar/${Number(req.user.id)}?v=${Date.now()}`,
    });
  } catch (error) {
    console.error("Profile picture upload error:", error);
    return res.status(500).json({ message: "Failed to save profile picture." });
  }
}

function escapeSvgText(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function sendDefaultProfilePicture(userId, res) {
  const user = await User.findByPk(userId, {
    attributes: ["id", "firstName", "lastName"],
  });
  if (!user) return res.sendStatus(404);

  const initials = [user.firstName, user.lastName]
    .filter(Boolean)
    .map((name) => String(name).trim().charAt(0))
    .join("")
    .toUpperCase() || "?";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#e2e8f0"/><text x="50" y="53" text-anchor="middle" dominant-baseline="middle" font-family="Arial,sans-serif" font-size="38" font-weight="700" fill="#475569">${escapeSvgText(initials)}</text></svg>`;

  res.setHeader("Cache-Control", "no-store");
  res.type("image/svg+xml");
  return res.status(200).send(svg);
}

async function getProfilePicture(req, res) {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.sendStatus(404);
  }
  try {
    const entries = await fs.promises.readdir(profilePictureDirectory);
    const filename = entries.find((name) =>
      name.startsWith(`${userId}-`) && /\.(jpg|png|webp)$/i.test(name)
    );
    if (!filename) {
      return await sendDefaultProfilePicture(userId, res);
    }
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.sendFile(path.join(profilePictureDirectory, filename));
  } catch (error) {
    if (error.code === "ENOENT") {
      try {
        return await sendDefaultProfilePicture(userId, res);
      } catch (fallbackError) {
        console.error("Default profile picture error:", fallbackError);
        return res.sendStatus(500);
      }
    }
    console.error("Profile picture read error:", error);
    return res.sendStatus(500);
  }
}

/* =========================================================
   HELPERS
========================================================= */

function sanitizeUser(user) {
  const safeUser = user?.toJSON
    ? user.toJSON()
    : { ...user };

  delete safeUser.password;
  delete safeUser.passwordHash;

  return safeUser;
}

function normalizeRole(role) {
  return String(role)
    .trim()
    .toUpperCase();
}

function normalizeEmail(email) {
  return String(email)
    .trim()
    .toLowerCase();
}

function parseBoolean(value) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value
      .trim()
      .toLowerCase();

    if (normalized === "true") {
      return true;
    }

    if (normalized === "false") {
      return false;
    }
  }

  return null;
}

function parseInteger(value) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  const num = Number(value);

  if (!Number.isInteger(num)) {
    return null;
  }

  return num;
}

function cleanString(value) {
  if (value === undefined || value === null) {
    return null;
  }

  const str = String(value).trim();

  return str.length > 0 ? str : null;
}

/* =========================================================
   GENERATE STUDENT ID
========================================================= */

async function generateStudentId(transaction) {
  const year = new Date()
    .getFullYear();

  const prefix = `MAU${year}`;

  const existingStudents =
    await Student.findAll({
      attributes: ["studentId"],
      where: {
        studentId: {
          [Op.like]: `${prefix}%`
        }
      },
      order: [
        ["id", "DESC"]
      ],
      transaction
    });

  let highestNumber = 0;

  for (const student of existingStudents) {
    const studentId =
      String(student.studentId || "");

    const match =
      studentId.match(
        new RegExp(
          `^${prefix}(\\d+)$`
        )
      );

    if (match) {
      const number =
        Number(match[1]);

      if (
        Number.isInteger(number) &&
        number > highestNumber
      ) {
        highestNumber = number;
      }
    }
  }

  let nextNumber =
    highestNumber + 1;

  while (true) {
    const candidate =
      `${prefix}${String(nextNumber).padStart(4, "0")}`;

    const existing =
      await Student.findOne({
        where: {
          studentId: candidate
        },
        transaction
      });

    if (!existing) {
      return candidate;
    }

    nextNumber += 1;
  }
}

/* =========================================================
   VALIDATE STUDENT INFORMATION
========================================================= */

function validateStudentInfo(data) {
  const errors = [];

  if (data.dateOfBirth) {
    const dob = new Date(data.dateOfBirth);

    if (isNaN(dob.getTime())) {
      errors.push(
        "Date of birth must be a valid date."
      );
    } else if (dob > new Date()) {
      errors.push(
        "Date of birth cannot be in the future."
      );
    }
  }

  if (data.gender) {
    const validGenders = [
      "MALE",
      "FEMALE",
      "OTHER"
    ];

    if (
      !validGenders.includes(
        String(data.gender).toUpperCase()
      )
    ) {
      errors.push(
        "Gender must be MALE, FEMALE, or OTHER."
      );
    }
  }

  if (
    data.yearLevel !== undefined &&
    data.yearLevel !== null &&
    data.yearLevel !== ""
  ) {
    const yearLevel = Number(data.yearLevel);

    if (
      !Number.isInteger(yearLevel) ||
      yearLevel < 1 ||
      yearLevel > 10
    ) {
      errors.push(
        "Year level must be a whole number between 1 and 10."
      );
    }
  }

  if (String(data.phone ?? "").trim() && !normalizeEthiopianMobile(data.phone)) {
    errors.push(
      "Enter a valid Ethiopian mobile number: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567."
    );
  }

  if (data.address) {
    const addressStr = String(
      data.address
    ).trim();

    if (addressStr.length > 255) {
      errors.push(
        "Address cannot exceed 255 characters."
      );
    }
  }

  return errors;
}

/* =========================================================
   GET MY PROFILE
========================================================= */

async function getMyProfile(req, res) {
  try {
    const user = await User.findByPk(
      req.user.id,
      {
        attributes: {
          exclude: ["password"]
        },
        include: [
          {
            model: Department,
            as: "department",
            attributes: ["id", "name", "code"]
          }
        ]
      }
    );

    if (!user) {
      return res.status(404).json({
        message: "User profile not found."
      });
    }

    const safeUser = sanitizeUser(user);

    let freshmanApplication = null;

    if (
      normalizeRole(user.role) ===
      "STUDENT"
    ) {
      const application =
        await FreshmanApplication.findOne({
          where: {
            userId: Number(user.id)
          },

          attributes: [
            "id",
            "applicationNumber",
            "status",
            "rejectionReason",
            "submittedAt",
            "reviewedAt",
            "reviewedBy",
            "createdAt",
            "updatedAt"
          ],

          order: [
            ["createdAt", "DESC"]
          ]
        });

      if (application) {
        const rawStatus = String(
          application.status || ""
        )
          .trim()
          .toLowerCase();

        let normalizedStatus = null;

        if (rawStatus === "pending") {
          normalizedStatus = "PENDING";
        } else if (rawStatus === "approved") {
          normalizedStatus = "APPROVED";
        } else if (rawStatus === "rejected") {
          normalizedStatus = "REJECTED";
        } else if (rawStatus) {
          normalizedStatus =
            rawStatus.toUpperCase();
        }

        freshmanApplication = {
          id: application.id,

          applicationNumber:
            application.applicationNumber ||
            null,

          status: normalizedStatus,

          rejectionReason:
            application.rejectionReason ||
            null,

          submittedAt:
            application.submittedAt ||
            null,

          reviewedAt:
            application.reviewedAt ||
            null,

          reviewedBy:
            application.reviewedBy
              ? Number(
                  application.reviewedBy
                )
              : null,

          createdAt:
            application.createdAt ||
            null,

          updatedAt:
            application.updatedAt ||
            null
        };
      }
    }

    let student = null;

    if (
      normalizeRole(user.role) ===
      "STUDENT"
    ) {
      student =
        await Student.findOne({
          where: {
            userId: Number(user.id)
          },

          attributes: [
            "id",
            "userId",
            "studentId",
            "firstName",
            "middleName",
            "lastName",
            "email",
            "dateOfBirth",
            "gender",
            "phone",
            "address",
            "enrollmentDate",
            "status",
            "programId",
            "curriculumId",
            "yearLevel"
          ]
        });
    }

    const studentProfile = student
      ? {
          id: student.id,
          userId: student.userId,
          studentId: student.studentId,
          firstName: student.firstName,
          middleName: student.middleName,
          lastName: student.lastName,
          email: student.email,
          dateOfBirth: student.dateOfBirth,
          gender: student.gender,
          phone: student.phone,
          address: student.address,
          enrollmentDate:
            student.enrollmentDate,
          status: student.status,
          programId: student.programId,
          curriculumId:
            student.curriculumId,
          yearLevel: student.yearLevel
        }
      : null;

    const responseUser = {
      ...safeUser,

      freshmanApplication,

      admissionStatus:
        freshmanApplication?.status ||
        null,

      student: studentProfile,

      studentId:
        student?.studentId ||
        null
    };

    return res.status(200).json({
      user: responseUser
    });

  } catch (error) {
    console.error(
      "getMyProfile error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load user profile."
    });
  }
}

/* =========================================================
   GET ALL USERS
========================================================= */

async function getUsers(req, res) {
  try {
    const users =
      await User.findAll({
        attributes: {
          exclude: ["password"]
        },
        include: [
          {
            model: Department,
            as: "department",
            attributes: ["id", "name", "code"]
          }
        ],
        order: [
          ["createdAt", "DESC"]
        ]
      });

    return res.status(200).json({
      users: users.map(
        sanitizeUser
      )
    });
  } catch (error) {
    console.error(
      "getUsers error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load users."
    });
  }
}

/* =========================================================
   GET USER BY ID
========================================================= */

async function getUserById(req, res) {
  try {
    const userId =
      Number(req.params.id);

    if (!Number.isInteger(userId)) {
      return res.status(400).json({
        message:
          "Invalid user ID."
      });
    }

    const user =
      await User.findByPk(
        userId,
        {
          attributes: {
            exclude: ["password"]
          },
          include: [
            {
              model: Department,
              as: "department",
              attributes: ["id", "name", "code"]
            }
          ]
        }
      );

    if (!user) {
      return res.status(404).json({
        message:
          "User not found."
      });
    }

    let student = null;

    if (user.role === "STUDENT") {
      student = await Student.findOne({
        where: { userId: user.id }
      });
    }

    return res.status(200).json({
      user: {
        ...sanitizeUser(user),
        student: student ? student.toJSON() : null
      }
    });
  } catch (error) {
    console.error(
      "getUserById error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load user."
    });
  }
}

/* =========================================================
   CREATE USER
========================================================= */

async function createUser(req, res) {
  const transaction =
    await sequelize.transaction();

  try {
    const {
      firstName,
      middleName,
      lastName,
      email,
      password,
      role,
      departmentId,
      collegeId,
      studentId,
      dateOfBirth,
      gender,
      phone,
      address,
      enrollmentDate,
      studentStatus,
      programId,
      curriculumId,
      yearLevel,
      // Faculty-specific
      staffId,
      academicRank,
      qualification,
      specialization
    } = req.body;

    if (
      firstName === undefined ||
      lastName === undefined ||
      email === undefined ||
      password === undefined ||
      role === undefined
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "First name, last name, email, password, and role are required."
      });
    }

    const cleanFirstName =
      String(firstName).trim();

    const cleanMiddleName =
      middleName !== undefined &&
      middleName !== null &&
      String(middleName).trim() !== ""
        ? String(middleName).trim()
        : null;

    const cleanLastName =
      String(lastName).trim();

    const normalizedEmail =
      normalizeEmail(email);

    const normalizedRole =
      normalizeRole(role);

    const cleanPassword =
      String(password);

    const cleanDepartmentId =
      parseInteger(departmentId);

    const cleanCollegeId =
      parseInteger(collegeId);

    if (!cleanFirstName) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "First name cannot be empty."
      });
    }

    if (!cleanLastName) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Last name cannot be empty."
      });
    }

    if (!normalizedEmail) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Email cannot be empty."
      });
    }

    if (!cleanPassword) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Password cannot be empty."
      });
    }

    if (
      !ALLOWED_ROLES.includes(
        normalizedRole
      )
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Invalid user role."
      });
    }

    const actorRole = normalizeRole(req.user?.role);
    if (!["ADMIN", "REGISTRAR"].includes(actorRole)) {
      await transaction.rollback();
      return res.status(403).json({
        message: "Only Admin or Registrar may create user accounts."
      });
    }

    if (
      actorRole === "REGISTRAR" &&
      !["DEPARTMENT_HEAD", "LECTURE", "STUDENT"].includes(normalizedRole)
    ) {
      await transaction.rollback();
      return res.status(403).json({
        message: "Registrar may create Department Head, Faculty, and Student accounts only."
      });
    }

    if (
      normalizedRole === "DEPARTMENT_HEAD" &&
      (!String(staffId || "").trim() || String(staffId).trim().length > 30)
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message: "A Faculty Staff ID of 1–30 characters is required for a Department Head account."
      });
    }

    if (cleanPassword.length < 8) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Password must contain at least 8 characters."
      });
    }

    /* -------------------------------------------------------
       DEPARTMENT VALIDATION
    ------------------------------------------------------- */

    const departmentRequiredRoles = [
      "LECTURE",
      "DEPARTMENT_HEAD"
    ];

    if (
      departmentRequiredRoles.includes(
        normalizedRole
      ) &&
      !cleanDepartmentId
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          `${normalizedRole} users must be assigned to a department.`
      });
    }

    let departmentForHead = null;
    if (cleanDepartmentId) {
      const department =
        await Department.findByPk(
          cleanDepartmentId,
          {
            transaction,
            lock: normalizedRole === "DEPARTMENT_HEAD"
              ? transaction.LOCK.UPDATE
              : undefined
          }
        );

      if (!department) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "The selected department does not exist."
        });
      }

      if (normalizedRole === "DEPARTMENT_HEAD") {
        if (String(department.status || "").toUpperCase() !== "ACTIVE") {
          await transaction.rollback();
          return res.status(400).json({
            message: "Choose an active department for a Department Head account."
          });
        }

        const existingHead = await User.findOne({
          where: { departmentId: cleanDepartmentId, role: "DEPARTMENT_HEAD" },
          transaction,
          lock: transaction.LOCK.UPDATE
        });
        if (existingHead) {
          await transaction.rollback();
          return res.status(409).json({
            message: "This department already has a Department Head. Reassign the existing head through the College Department Head workflow first."
          });
        }
        departmentForHead = department;
      }
    }

    if (normalizedRole === "COLLEAGUE_DEAN") {
      if (!cleanCollegeId) {
        await transaction.rollback();
        return res.status(400).json({
          message: "A College account must be assigned to a college."
        });
      }
      const college = await College.findByPk(cleanCollegeId, { transaction });
      if (!college || college.status !== "ACTIVE") {
        await transaction.rollback();
        return res.status(400).json({
          message: "Select an active college for this account."
        });
      }
    }

    /* -------------------------------------------------------
       STUDENT INFORMATION VALIDATION
    ------------------------------------------------------- */

    if (normalizedRole === "STUDENT") {
      const studentErrors =
        validateStudentInfo({
          dateOfBirth,
          gender,
          phone,
          address,
          yearLevel
        });

      if (studentErrors.length > 0) {
        await transaction.rollback();

        return res.status(400).json({
          message: studentErrors[0]
        });
      }
    }

    /* -------------------------------------------------------
       CHECK DUPLICATE EMAIL
    ------------------------------------------------------- */

    const existingUser =
      await User.findOne({
        where: {
          email: normalizedEmail
        },
        transaction
      });

    if (existingUser) {
      await transaction.rollback();

      return res.status(409).json({
        message:
          "A user with this email already exists."
      });
    }

    /* -------------------------------------------------------
       CHECK DUPLICATE LECTURE / DEPARTMENT HEAD STAFF ID
    ------------------------------------------------------- */

    if (
      ["LECTURE", "DEPARTMENT_HEAD"].includes(normalizedRole) &&
      staffId &&
      String(staffId).trim()
    ) {
      const existingStaff =
        await User.findOne({
          where: {
            staffId: String(staffId).trim()
          },
          transaction
        });

      if (existingStaff) {
        await transaction.rollback();

        return res.status(409).json({
          message:
            "A user with this staff ID already exists."
        });
      }
    }

    /* -------------------------------------------------------
       HASH PASSWORD
    ------------------------------------------------------- */

    const hashedPassword =
      await bcrypt.hash(
        cleanPassword,
        10
      );

    /* -------------------------------------------------------
       CREATE USER
    ------------------------------------------------------- */

    const user =
      await User.create(
        {
          firstName: cleanFirstName,

          middleName: cleanMiddleName,

          lastName: cleanLastName,

          email: normalizedEmail,

          password: hashedPassword,

          role: normalizedRole,

          departmentId: cleanDepartmentId,

          collegeId: normalizedRole === "COLLEAGUE_DEAN" ? cleanCollegeId : null,

          isActive: true,

          // Preserve the faculty identity needed when a Department Head is reassigned.
          staffId:
            ["LECTURE", "DEPARTMENT_HEAD"].includes(normalizedRole)
              ? cleanString(staffId)
              : null,

          academicRank:
            normalizedRole === "LECTURE"
              ? cleanString(academicRank)
              : null,

          qualification:
            normalizedRole === "LECTURE"
              ? cleanString(qualification)
              : null,

          specialization:
            normalizedRole === "LECTURE"
              ? cleanString(specialization)
              : null
        },
        {
          transaction
        }
      );

    if (departmentForHead) {
      departmentForHead.headName = `${cleanFirstName} ${cleanLastName}`.trim();
      await departmentForHead.save({ transaction });
    }

    /* -------------------------------------------------------
       CREATE STUDENT PROFILE AUTOMATICALLY
    ------------------------------------------------------- */

    let createdStudent =
      null;

    if (
      normalizedRole === "STUDENT"
    ) {
      let generatedStudentId;

      if (
        studentId !== undefined &&
        String(studentId).trim()
      ) {
        generatedStudentId =
          String(studentId)
            .trim()
            .toUpperCase();

        const existingStudent =
          await Student.findOne({
            where: {
              studentId:
                generatedStudentId
            },
            transaction
          });

        if (existingStudent) {
          await transaction.rollback();

          return res.status(409).json({
            message:
              "A student with this student ID already exists."
          });
        }
      } else {
        generatedStudentId =
          await generateStudentId(
            transaction
          );
      }

      const today =
        new Date()
          .toISOString()
          .slice(0, 10);

      createdStudent =
        await Student.create(
          {
            userId: user.id,

            studentId: generatedStudentId,

            firstName: cleanFirstName,

            middleName: cleanMiddleName,

            lastName: cleanLastName,

            email: normalizedEmail,

            dateOfBirth: dateOfBirth || null,

            gender: gender
              ? String(gender).toUpperCase()
              : null,

            phone: normalizeEthiopianMobile(phone) || null,

            address: cleanString(address),

            enrollmentDate:
              enrollmentDate || today,

            status: studentStatus
              ? String(studentStatus).toUpperCase()
              : "ACTIVE",

            programId:
              parseInteger(programId),

            curriculumId:
              parseInteger(curriculumId),

            departmentProgram: cleanDepartmentId
              ? (await Department.findByPk(cleanDepartmentId, {
                  attributes: ["program"],
                  transaction,
                }))?.program || null
              : null,

            yearLevel:
              parseInteger(yearLevel)
          },
          {
            transaction
          }
        );
    }

    await transaction.commit();

    return res.status(201).json({
      message:
        normalizedRole === "STUDENT"
          ? "Student user and student profile created successfully."
          : "User created successfully.",

      user:
        sanitizeUser(user),

      student:
        createdStudent
          ? createdStudent.toJSON()
          : null
    });
  } catch (error) {
    console.error(
      "createUser error:",
      error
    );

    if (
      !transaction.finished
    ) {
      await transaction.rollback();
    }

    if (
      error.name ===
      "SequelizeValidationError"
    ) {
      return res.status(400).json({
        message:
          error.errors?.[0]?.message ||
          "Invalid user data."
      });
    }

    if (
      error.name ===
      "SequelizeUniqueConstraintError"
    ) {
      return res.status(409).json({
        message:
          error.errors?.[0]?.message ||
          "A user or student with the same unique value already exists."
      });
    }

    return res.status(500).json({
      message:
        "Failed to create user."
    });
  }
}

/* =========================================================
   UPDATE USER
========================================================= */

async function updateUser(req, res) {
  const transaction =
    await sequelize.transaction();

  try {
    const userId =
      Number(req.params.id);

    if (!Number.isInteger(userId)) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Invalid user ID."
      });
    }

    const user =
      await User.findByPk(
        userId,
        {
          transaction
        }
      );

    if (!user) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "User not found."
      });
    }

    const {
      firstName,
      middleName,
      lastName,
      email,
      password,
      role,
      isActive,
      departmentId,
      collegeId,
      studentId,
      dateOfBirth,
      gender,
      phone,
      address,
      enrollmentDate,
      studentStatus,
      programId,
      curriculumId,
      yearLevel,
      // Faculty-specific
      staffId,
      academicRank,
      qualification,
      specialization
    } = req.body;

    const originalRole =
      user.role;

    const originalDepartmentId =
      user.departmentId;

    const originalIsActive =
      user.isActive;

    /* -------------------------------------------------------
       FIRST NAME
    ------------------------------------------------------- */

    if (firstName !== undefined) {
      const cleanFirstName =
        String(firstName).trim();

      if (!cleanFirstName) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "First name cannot be empty."
        });
      }

      user.firstName =
        cleanFirstName;
    }

    /* -------------------------------------------------------
       MIDDLE NAME
    ------------------------------------------------------- */

    if (middleName !== undefined) {
      user.middleName =
        String(middleName).trim() || null;
    }

    /* -------------------------------------------------------
       LAST NAME
    ------------------------------------------------------- */

    if (lastName !== undefined) {
      const cleanLastName =
        String(lastName).trim();

      if (!cleanLastName) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "Last name cannot be empty."
        });
      }

      user.lastName =
        cleanLastName;
    }

    /* -------------------------------------------------------
       EMAIL
    ------------------------------------------------------- */

    if (email !== undefined) {
      const normalizedEmail =
        normalizeEmail(email);

      if (!normalizedEmail) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "Email cannot be empty."
        });
      }

      const emailOwner =
        await User.findOne({
          where: {
            email:
              normalizedEmail,

            id: {
              [Op.ne]:
                userId
            }
          },
          transaction
        });

      if (emailOwner) {
        await transaction.rollback();

        return res.status(409).json({
          message:
            "Another user already uses this email."
        });
      }

      user.email =
        normalizedEmail;
    }

    /* -------------------------------------------------------
       ROLE
    ------------------------------------------------------- */

    let requestedRole =
      user.role;

    if (role !== undefined) {
      requestedRole =
        normalizeRole(role);

      if (
        !ALLOWED_ROLES.includes(
          requestedRole
        )
      ) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "Invalid user role."
        });
      }

      if (
        originalRole === "ADMIN" &&
        requestedRole !== "ADMIN" &&
        originalIsActive === true
      ) {
        const activeAdminCount =
          await User.count({
            where: {
              role: "ADMIN",
              isActive: true
            },
            transaction
          });

        if (
          activeAdminCount <= 1
        ) {
          await transaction.rollback();

          return res.status(400).json({
            message:
              "The last active administrator cannot be changed to another role."
          });
        }
      }

      user.role =
        requestedRole;
    }

    if (
      requestedRole === "DEPARTMENT_HEAD" &&
      originalRole !== "DEPARTMENT_HEAD"
    ) {
      await transaction.rollback();
      return res.status(403).json({
        message: "Department Head assignments must be made by the College through DepartmentHead Management."
      });
    }

    if (
      originalRole === "DEPARTMENT_HEAD" &&
      requestedRole !== "DEPARTMENT_HEAD"
    ) {
      await transaction.rollback();
      return res.status(403).json({
        message: "Department Head role changes must be made through College DepartmentHead Management."
      });
    }

    /* -------------------------------------------------------
       DEPARTMENT
    ------------------------------------------------------- */

    const finalRole = user.role;
    const normalizedPhone = normalizeEthiopianMobile(phone);

    if (finalRole === "STUDENT" && phone !== undefined && String(phone).trim() && !normalizedPhone) {
      await transaction.rollback();
      return res.status(400).json({
        message: "Enter a valid Ethiopian mobile number: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.",
      });
    }

    if (departmentId !== undefined) {
      const cleanDepartmentId =
        parseInteger(departmentId);

      if (
        originalRole === "DEPARTMENT_HEAD" &&
        Number(cleanDepartmentId || 0) !== Number(originalDepartmentId || 0)
      ) {
        await transaction.rollback();
        return res.status(403).json({
          message: "Department Head department changes must be made through College DepartmentHead Management."
        });
      }

      if (cleanDepartmentId) {
        const department =
          await Department.findByPk(
            cleanDepartmentId,
            { transaction }
          );

        if (!department) {
          await transaction.rollback();

          return res.status(400).json({
            message:
              "The selected department does not exist."
          });
        }
      }

      user.departmentId =
        cleanDepartmentId;
    }

    // Validate department requirement for final role
    const departmentRequiredRoles = [
      "LECTURE",
      "DEPARTMENT_HEAD"
    ];

    if (
      departmentRequiredRoles.includes(
        finalRole
      ) &&
      !user.departmentId
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          `${finalRole} users must be assigned to a department.`
      });
    }

    const finalCollegeId = collegeId === undefined
      ? parseInteger(user.collegeId)
      : parseInteger(collegeId);

    if (finalRole === "COLLEAGUE_DEAN") {
      if (!finalCollegeId) {
        await transaction.rollback();
        return res.status(400).json({
          message: "A College account must be assigned to a college."
        });
      }
      const college = await College.findByPk(finalCollegeId, { transaction });
      if (!college || college.status !== "ACTIVE") {
        await transaction.rollback();
        return res.status(400).json({
          message: "Select an active college for this account."
        });
      }
      user.collegeId = finalCollegeId;
    } else {
      user.collegeId = null;
    }

    /* -------------------------------------------------------
       LECTURE-SPECIFIC FIELDS
    ------------------------------------------------------- */

    if (staffId !== undefined) {
      const cleanStaffId =
        cleanString(staffId);

      // Check uniqueness if non-empty
      if (cleanStaffId) {
        const owner = await User.findOne({
          where: {
            staffId: cleanStaffId,
            id: { [Op.ne]: userId }
          },
          transaction
        });

        if (owner) {
          await transaction.rollback();

          return res.status(409).json({
            message:
              "Another user already uses this staff ID."
          });
        }
      }

      user.staffId = cleanStaffId;
    }

    if (academicRank !== undefined) {
      user.academicRank =
        cleanString(academicRank);
    }

    if (qualification !== undefined) {
      user.qualification =
        cleanString(qualification);
    }

    if (specialization !== undefined) {
      user.specialization =
        cleanString(specialization);
    }

    /* -------------------------------------------------------
       PASSWORD
    ------------------------------------------------------- */

    if (password !== undefined) {
      const cleanPassword =
        String(password);

      if (
        cleanPassword.length < 8
      ) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "Password must contain at least 8 characters."
        });
      }

      user.password =
        await bcrypt.hash(
          cleanPassword,
          10
        );
    }

    /* -------------------------------------------------------
       ACTIVE STATUS
    ------------------------------------------------------- */

    if (isActive !== undefined) {
      const requestedActive =
        parseBoolean(isActive);

      if (
        requestedActive === null
      ) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "isActive must be true or false."
        });
      }

      if (
        userId === req.user.id &&
        !requestedActive
      ) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "You cannot deactivate your own account."
        });
      }

      if (
        originalRole === "ADMIN" &&
        originalIsActive === true &&
        !requestedActive
      ) {
        const activeAdminCount =
          await User.count({
            where: {
              role: "ADMIN",
              isActive: true
            },
            transaction
          });

        if (
          activeAdminCount <= 1
        ) {
          await transaction.rollback();

          return res.status(400).json({
            message:
              "The last active administrator cannot be deactivated."
          });
        }
      }

      user.isActive =
        requestedActive;
    }

    /* -------------------------------------------------------
       FINAL ADMIN SAFETY CHECK
    ------------------------------------------------------- */

    if (
      originalRole === "ADMIN" &&
      originalIsActive === true
    ) {
      const finalRoleCheck =
        user.role;

      const finalIsActive =
        user.isActive;

      if (
        finalRoleCheck !== "ADMIN" ||
        finalIsActive !== true
      ) {
        const activeAdminCount =
          await User.count({
            where: {
              role: "ADMIN",
              isActive: true
            },
            transaction
          });

        if (
          activeAdminCount <= 1
        ) {
          await transaction.rollback();

          return res.status(400).json({
            message:
              "The last active administrator cannot be removed."
          });
        }
      }
    }

    /* -------------------------------------------------------
       SAVE USER
    ------------------------------------------------------- */

    await user.save({
      transaction
    });

    /* -------------------------------------------------------
       STUDENT PROFILE
    ------------------------------------------------------- */

    let student =
      await Student.findOne({
        where: {
          userId: user.id
        },
        transaction
      });

    if (
      user.role === "STUDENT" &&
      !student
    ) {
      let generatedStudentId;

      if (
        studentId !== undefined &&
        String(studentId).trim()
      ) {
        generatedStudentId =
          String(studentId)
            .trim()
            .toUpperCase();

        const existingStudent =
          await Student.findOne({
            where: {
              studentId:
                generatedStudentId
            },
            transaction
          });

        if (existingStudent) {
          await transaction.rollback();

          return res.status(409).json({
            message:
              "A student with this student ID already exists."
          });
        }
      } else {
        generatedStudentId =
          await generateStudentId(
            transaction
          );
      }

      const today =
        new Date()
          .toISOString()
          .slice(0, 10);

      student =
        await Student.create(
          {
            userId: user.id,

            studentId: generatedStudentId,

            firstName: user.firstName,

            middleName:
              user.middleName || null,

            lastName: user.lastName,

            email: user.email,

            dateOfBirth: dateOfBirth || null,

            gender: gender
              ? String(gender).toUpperCase()
              : null,

            phone: normalizedPhone || null,

            address: cleanString(address),

            enrollmentDate:
              enrollmentDate || today,

            status: studentStatus
              ? String(studentStatus).toUpperCase()
              : "ACTIVE",

            programId:
              parseInteger(programId),

            curriculumId:
              parseInteger(curriculumId),

            departmentProgram: user.departmentId
              ? (await Department.findByPk(user.departmentId, {
                  attributes: ["program"],
                  transaction,
                }))?.program || null
              : null,

            yearLevel:
              parseInteger(yearLevel)
          },
          {
            transaction
          }
        );
    }

    if (student) {
      let studentChanged = false;

      if (departmentId !== undefined && user.role === "STUDENT") {
        const assignedDepartment = user.departmentId
          ? await Department.findByPk(user.departmentId, {
              attributes: ["program"],
              transaction,
            })
          : null;
        const configuredDepartmentProgram = assignedDepartment?.program || null;
        if (student.departmentProgram !== configuredDepartmentProgram) {
          student.departmentProgram = configuredDepartmentProgram;
          studentChanged = true;
        }
      }

      if (student.firstName !== user.firstName) {
        student.firstName = user.firstName;
        studentChanged = true;
      }

      if (
        (student.middleName || null) !==
        (user.middleName || null)
      ) {
        student.middleName =
          user.middleName || null;
        studentChanged = true;
      }

      if (student.lastName !== user.lastName) {
        student.lastName = user.lastName;
        studentChanged = true;
      }

      if (student.email !== user.email) {
        student.email = user.email;
        studentChanged = true;
      }

      if (dateOfBirth !== undefined) {
        const newDob = dateOfBirth || null;

        if (student.dateOfBirth !== newDob) {
          student.dateOfBirth = newDob;
          studentChanged = true;
        }
      }

      if (gender !== undefined) {
        const newGender = gender
          ? String(gender).toUpperCase()
          : null;

        if (student.gender !== newGender) {
          student.gender = newGender;
          studentChanged = true;
        }
      }

      if (phone !== undefined) {
        const newPhone = normalizedPhone || null;

        if (student.phone !== newPhone) {
          student.phone = newPhone;
          studentChanged = true;
        }
      }

      if (address !== undefined) {
        const newAddress = cleanString(address);

        if (student.address !== newAddress) {
          student.address = newAddress;
          studentChanged = true;
        }
      }

      if (enrollmentDate !== undefined) {
        const newEnrollmentDate =
          enrollmentDate || null;

        if (
          student.enrollmentDate !==
          newEnrollmentDate
        ) {
          student.enrollmentDate =
            newEnrollmentDate;
          studentChanged = true;
        }
      }

      if (studentStatus !== undefined) {
        const newStatus = studentStatus
          ? String(studentStatus).toUpperCase()
          : "ACTIVE";

        if (student.status !== newStatus) {
          student.status = newStatus;
          studentChanged = true;
        }
      }

      if (programId !== undefined) {
        const newProgramId = parseInteger(programId);

        if (student.programId !== newProgramId) {
          if (!student.programId || Number(student.yearLevel) === 1) {
            await transaction.rollback();
            return res.status(400).json({
              message: "Use Academic Placement to assign a Freshman after academic eligibility and preference checks are complete.",
            });
          }
          student.programId = newProgramId;
          studentChanged = true;
        }
      }

      if (curriculumId !== undefined) {
        const newCurriculumId =
          parseInteger(curriculumId);

        if (
          student.curriculumId !==
          newCurriculumId
        ) {
          if (!student.programId || Number(student.yearLevel) === 1) {
            await transaction.rollback();
            return res.status(400).json({
              message: "Use Academic Placement to assign a Freshman curriculum after eligibility checks are complete.",
            });
          }
          student.curriculumId =
            newCurriculumId;
          studentChanged = true;
        }
      }

      if (yearLevel !== undefined) {
        const newYearLevel = parseInteger(yearLevel);

        if (!Number.isInteger(newYearLevel) || newYearLevel < 1 || newYearLevel > 10) {
          await transaction.rollback();
          return res.status(400).json({ message: "Year level must be a whole number from 1 to 10." });
        }

        if (student.programId) {
          const program = await Program.findByPk(student.programId, { transaction });
          const department = program
            ? await Department.findByPk(program.departmentId, { transaction })
            : null;
          const maxYear = Math.min(
            Number(program?.durationYears || department?.durationYears || 10),
            Number(department?.durationYears || program?.durationYears || 10)
          );
          if (newYearLevel > maxYear) {
            await transaction.rollback();
            return res.status(400).json({
              message: `This student's program/department ends at Year ${maxYear}; year level cannot be set to Year ${newYearLevel}.`,
            });
          }
        }

        const currentYearLevel = Number(student.yearLevel) || 1;
        if (newYearLevel > currentYearLevel) {
          const progression = await getFreshmanProgression(student.id, { student });
          const freshmanManaged = currentYearLevel <= 1 ||
            progression.preferredDepartmentIds.length > 0 ||
            Boolean(progression.allocationRunAt);

          if (freshmanManaged && (!student.programId || progression.status !== "PLACED")) {
            await transaction.rollback();
            return res.status(400).json({
              message: progression.reason || "Complete Freshman progression and department placement before advancing year level.",
            });
          }

          if (freshmanManaged && newYearLevel > 2 && progression.outstandingRetakeCourses.length > 0) {
            const courseCodes = progression.outstandingRetakeCourses
              .map((course) => course.courseCode)
              .filter(Boolean)
              .join(", ");
            await transaction.rollback();
            return res.status(400).json({
              message: `The student must pass the outstanding Freshman course retake${courseCodes ? ` (${courseCodes})` : ""} before advancing beyond Year 2.`,
            });
          }
        }

        if (student.yearLevel !== newYearLevel) {
          student.yearLevel = newYearLevel;
          studentChanged = true;
        }
      }

      if (
        studentId !== undefined &&
        String(studentId).trim() &&
        String(studentId).trim().toUpperCase() !==
          String(student.studentId)
      ) {
        const requestedStudentId =
          String(studentId).trim().toUpperCase();

        const existingStudent =
          await Student.findOne({
            where: {
              studentId: requestedStudentId,
              id: { [Op.ne]: student.id }
            },
            transaction
          });

        if (existingStudent) {
          await transaction.rollback();

          return res.status(409).json({
            message:
              "Another student already uses this student ID."
          });
        }

        student.studentId = requestedStudentId;
        studentChanged = true;
      }

      if (studentChanged) {
        await student.save({ transaction });
      }
    }

    await transaction.commit();

    return res.status(200).json({
      message: "User updated successfully.",
      user: sanitizeUser(user),
      student: student ? student.toJSON() : null
    });
  } catch (error) {
    console.error("updateUser error:", error);

    if (!transaction.finished) {
      await transaction.rollback();
    }

    if (error.name === "SequelizeValidationError") {
      return res.status(400).json({
        message:
          error.errors?.[0]?.message ||
          "Invalid user data."
      });
    }

    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        message:
          error.errors?.[0]?.message ||
          "A user or student with the same unique value already exists."
      });
    }

    return res.status(500).json({
      message: "Failed to update user."
    });
  }
}

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
  getMyProfile,
  uploadMyProfilePicture,
  getProfilePicture,
  getUsers,
  getUserById,
  createUser,
  updateUser
};
