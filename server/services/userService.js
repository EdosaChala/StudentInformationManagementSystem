const { Op } = require("sequelize");

const sequelize = require("../config/database");

const User = require("../models/User");
const Student = require("../models/Student");

const {
  hashPassword
} = require("./authService");
const { isValidGmailEmail } = require("../utils/emailValidation");

/* =========================================================
   GENERATE STUDENT ID
========================================================= */

async function generateStudentId(transaction) {
  const year =
    new Date().getFullYear();

  const prefix =
    `MAU${year}`;

  const students =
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

  for (const student of students) {
    const currentId =
      String(
        student.studentId || ""
      );

    const match =
      currentId.match(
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
          studentId:
            candidate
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
   CREATE USER / PUBLIC REGISTRATION
========================================================= */

async function createUser({
  firstName,
  lastName,
  email,
  password
}) {
  const transaction =
    await sequelize.transaction();

  try {
    /* -------------------------------------------------------
       VALIDATION
    ------------------------------------------------------- */

    const cleanFirstName =
      String(firstName || "")
        .trim();

    const cleanLastName =
      String(lastName || "")
        .trim();

    const cleanEmail =
      String(email || "")
        .trim()
        .toLowerCase();

    const cleanPassword =
      String(password || "");

    if (
      !cleanFirstName ||
      !cleanLastName ||
      !cleanEmail ||
      !cleanPassword
    ) {
      throw new Error(
        "First name, last name, email, and password are required."
      );
    }

    if (!isValidGmailEmail(cleanEmail)) {
      throw new Error(
        "Please provide a valid Gmail address ending in @gmail.com."
      );
    }

    if (
      cleanPassword.length < 8
    ) {
      throw new Error(
        "Password must contain at least 8 characters."
      );
    }

    /* -------------------------------------------------------
       CHECK DUPLICATE USER
    ------------------------------------------------------- */

    const existingUser =
      await User.findOne({
        where: {
          email:
            cleanEmail
        },
        transaction
      });

    if (existingUser) {
      throw new Error(
        "A user with this email already exists."
      );
    }

    /* -------------------------------------------------------
       HASH PASSWORD
    ------------------------------------------------------- */

    const hashedPassword =
      await hashPassword(
        cleanPassword
      );

    /* -------------------------------------------------------
       CREATE USER
       
       IMPORTANT:
       Public registration always creates STUDENT.
       The request cannot choose a privileged role.
    ------------------------------------------------------- */

    const user =
      await User.create(
        {
          firstName:
            cleanFirstName,

          lastName:
            cleanLastName,

          email:
            cleanEmail,

          password:
            hashedPassword,

          role:
            "STUDENT",

          isActive:
            true
        },
        {
          transaction
        }
      );

    /* -------------------------------------------------------
       CREATE LINKED STUDENT PROFILE
    ------------------------------------------------------- */

    const studentId =
      await generateStudentId(
        transaction
      );

    const enrollmentDate =
      new Date()
        .toISOString()
        .slice(0, 10);

    const student =
      await Student.create(
        {
          userId:
            user.id,

          studentId,

          firstName:
            cleanFirstName,

          lastName:
            cleanLastName,

          email:
            cleanEmail,

          enrollmentDate,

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

    await transaction.commit();

    /* -------------------------------------------------------
       SAFE RESPONSE
    ------------------------------------------------------- */

    const userData =
      user.toJSON();

    delete userData.password;

    return {
      ...userData,

      student: {
        id:
          student.id,

        studentId:
          student.studentId,

        userId:
          student.userId,

        firstName:
          student.firstName,

        lastName:
          student.lastName,

        email:
          student.email,

        enrollmentDate:
          student.enrollmentDate,

        status:
          student.status
      }
    };
  } catch (error) {
    if (
      !transaction.finished
    ) {
      await transaction.rollback();
    }

    throw error;
  }
}

module.exports = {
  createUser
};
