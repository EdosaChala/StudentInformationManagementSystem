const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");

const sequelize = require("../config/database");
const User = require("../models/User");
const Student = require("../models/Student");
const FreshmanApplication = require("../models/FreshmanApplication");

const ALLOWED_ROLES = [
  "ADMIN",
  "REGISTRAR",
  "DEPARTMENT_HEAD",
  "LECTURE",
  "STUDENT",
  "COLLEAGUE"
];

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

/* =========================================================
   GENERATE STUDENT ID
========================================================= */

/*
 * Generates IDs such as:
 *
 * MAU20260001
 * MAU20260002
 * MAU20260003
 *
 * Existing student IDs with other formats are preserved.
 */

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
   GET MY PROFILE
========================================================= */

/* =========================================================
   GET MY PROFILE
   Includes freshman admission/application status
========================================================= */

async function getMyProfile(req, res) {
  try {
    const user = await User.findByPk(
      req.user.id,
      {
        attributes: {
          exclude: ["password"]
        }
      }
    );

    if (!user) {
      return res.status(404).json({
        message: "User profile not found."
      });
    }

    const safeUser = sanitizeUser(user);

    let freshmanApplication = null;

    /*
     * Freshman applicants are stored as STUDENT users
     * and linked to freshman_applications through userId.
     */
    if (normalizeRole(user.role) === "STUDENT") {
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
          normalizedStatus = rawStatus.toUpperCase();
        }

        freshmanApplication = {
          id: application.id,

          applicationNumber:
            application.applicationNumber || null,

          status: normalizedStatus,

          rejectionReason:
            application.rejectionReason || null,

          submittedAt:
            application.submittedAt || null,

          reviewedAt:
            application.reviewedAt || null,

          reviewedBy:
            application.reviewedBy
              ? Number(application.reviewedBy)
              : null,

          createdAt:
            application.createdAt || null,

          updatedAt:
            application.updatedAt || null
        };
      }
    }

    /*
     * Keep the normal user information unchanged,
     * while adding freshman admission information.
     */
    const responseUser = {
      ...safeUser,

      freshmanApplication,

      admissionStatus:
        freshmanApplication?.status || null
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
          }
        }
      );

    if (!user) {
      return res.status(404).json({
        message:
          "User not found."
      });
    }

    return res.status(200).json({
      user: sanitizeUser(user)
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
      lastName,
      email,
      password,
      role,
      studentId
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

    const cleanLastName =
      String(lastName).trim();

    const normalizedEmail =
      normalizeEmail(email);

    const normalizedRole =
      normalizeRole(role);

    const cleanPassword =
      String(password);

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

    if (cleanPassword.length < 8) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Password must contain at least 8 characters."
      });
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
          firstName:
            cleanFirstName,

          lastName:
            cleanLastName,

          email:
            normalizedEmail,

          password:
            hashedPassword,

          role:
            normalizedRole,

          isActive:
            true
        },
        {
          transaction
        }
      );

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
          String(studentId).trim();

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
            userId:
              user.id,

            studentId:
              generatedStudentId,

            firstName:
              cleanFirstName,

            lastName:
              cleanLastName,

            email:
              normalizedEmail,

            enrollmentDate:
              today,

            status:
              "ACTIVE",

            programId:
              null,

            curriculumId:
              null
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
      lastName,
      email,
      password,
      role,
      isActive,
      studentId
    } = req.body;

    const originalRole =
      user.role;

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

      /*
       * Prevent removing the final active ADMIN.
       */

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
      const finalRole =
        user.role;

      const finalIsActive =
        user.isActive;

      if (
        finalRole !== "ADMIN" ||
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

    /*
     * If the account is being changed TO STUDENT and
     * there is no profile yet, create one automatically.
     */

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
          String(studentId).trim();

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
            userId:
              user.id,

            studentId:
              generatedStudentId,

            firstName:
              user.firstName,

            lastName:
              user.lastName,

            email:
              user.email,

            enrollmentDate:
              today,

            status:
              "ACTIVE",

            programId:
              null,

            curriculumId:
              null
          },
          {
            transaction
          }
        );
    }

    /*
     * Synchronize an existing student profile when the
     * corresponding user information changes.
     *
     * We deliberately keep the student profile even if
     * the user role changes away from STUDENT, so academic
     * history is not accidentally deleted.
     */

    if (student) {
      let studentChanged =
        false;

      if (
        student.firstName !==
        user.firstName
      ) {
        student.firstName =
          user.firstName;

        studentChanged =
          true;
      }

      if (
        student.lastName !==
        user.lastName
      ) {
        student.lastName =
          user.lastName;

        studentChanged =
          true;
      }

      if (
        student.email !==
        user.email
      ) {
        student.email =
          user.email;

        studentChanged =
          true;
      }

      if (
        studentId !== undefined &&
        String(studentId).trim() &&
        String(studentId).trim() !==
          String(student.studentId)
      ) {
        const requestedStudentId =
          String(studentId).trim();

        const existingStudent =
          await Student.findOne({
            where: {
              studentId:
                requestedStudentId,

              id: {
                [Op.ne]:
                  student.id
              }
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

        student.studentId =
          requestedStudentId;

        studentChanged =
          true;
      }

      if (studentChanged) {
        await student.save({
          transaction
        });
      }
    }

    await transaction.commit();

    return res.status(200).json({
      message:
        "User updated successfully.",

      user:
        sanitizeUser(user),

      student:
        student
          ? student.toJSON()
          : null
    });
  } catch (error) {
    console.error(
      "updateUser error:",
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
        "Failed to update user."
    });
  }
}

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
  getMyProfile,
  getUsers,
  getUserById,
  createUser,
  updateUser
};