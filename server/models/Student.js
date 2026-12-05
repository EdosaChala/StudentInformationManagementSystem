const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { isValidGmailEmail } = require("../utils/emailValidation");
const { isValidEthiopianMobile } = require("../utils/ethiopianValidation");

const Student = sequelize.define(
  "Student",
  {
    /*
    |--------------------------------------------------------------------------
    | Primary Key
    |--------------------------------------------------------------------------
    */

    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    /*
    |--------------------------------------------------------------------------
    | User Account
    |--------------------------------------------------------------------------
    |
    | Links one student profile to one SIMS user account.
    |
    */

    userId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      unique: true,
      field: "userid",
    },

    /*
    |--------------------------------------------------------------------------
    | Academic Structure
    |--------------------------------------------------------------------------
    |
    | programId
    |   -> Student's academic program
    |
    | curriculumId
    |   -> Curriculum followed by the student
    |
    | Department scope is resolved through:
    |
    | Student
    |   -> Program
    |      -> Department
    |         -> College
    |
    | This avoids storing duplicate department information.
    |
    */

    programId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    curriculumId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    // Program configured on the assigned department. Formal programId remains the canonical
    // relationship when a full Program/Curriculum placement has been finalized.
    departmentProgram: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },

    degreeLevel: {
      type: DataTypes.STRING(20),
      allowNull: true,
      validate: {
        isIn: {
          args: [["DIPLOMA", "BACHELOR", "MASTER", "PHD"]],
          msg: "Degree level must be DIPLOMA, BACHELOR, MASTER, or PHD.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Student Identification
    |--------------------------------------------------------------------------
    */

    studentId: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,

      validate: {
        notEmpty: {
          msg: "Student ID is required.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Personal Information
    |--------------------------------------------------------------------------
    */

    firstName: {
      type: DataTypes.STRING(100),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "First name is required.",
        },
        len: {
          args: [2, 100],
          msg: "First name must be between 2 and 100 characters.",
        },
      },
    },

    middleName: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },

    lastName: {
      type: DataTypes.STRING(100),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Last name is required.",
        },
        len: {
          args: [2, 100],
          msg: "Last name must be between 2 and 100 characters.",
        },
      },
    },

    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,

      validate: {
        notEmpty: {
          msg: "Student email is required.",
        },

        isGmailEmail(value) {
          if (!isValidGmailEmail(value)) {
            throw new Error(
              "Student email must be a valid Gmail address ending in @gmail.com."
            );
          }
        },
      },
    },

    dateOfBirth: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },

    gender: {
      type: DataTypes.ENUM(
        "MALE",
        "FEMALE",
        "OTHER"
      ),
      allowNull: true,
    },

    phone: {
      type: DataTypes.STRING(30),
      allowNull: true,
      validate: {
        isEthiopianMobile(value) {
          if (value && !isValidEthiopianMobile(value)) {
            throw new Error("Enter a valid Ethiopian mobile number (09XXXXXXXX, 07XXXXXXXX, +2519XXXXXXXX, or +2517XXXXXXXX).");
          }
        },
      },
    },

    address: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Enrollment Information
    |--------------------------------------------------------------------------
    */

    enrollmentDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },

    /*
    |--------------------------------------------------------------------------
    | Student Status
    |--------------------------------------------------------------------------
    |
    | ACTIVE
    | INACTIVE
    | GRADUATED
    |
    */

    status: {
      type: DataTypes.ENUM(
        "ACTIVE",
        "INACTIVE",
        "GRADUATED"
      ),

      allowNull: false,

      defaultValue: "ACTIVE",
    },

    /*
    |--------------------------------------------------------------------------
    | Year Level
    |--------------------------------------------------------------------------
    */

    yearLevel: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg: "Year level must be a whole number.",
        },

        min: {
          args: [1],
          msg: "Year level must be at least 1.",
        },

        max: {
          args: [10],
          msg: "Year level cannot exceed 10.",
        },
      },
    },
  },
  {
    /*
    |--------------------------------------------------------------------------
    | Database Configuration
    |--------------------------------------------------------------------------
    */

    tableName: "students",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    |
    | These indexes help the department-scoped queries used by:
    |
    | Department Head
    | Faculty
    | Registrar
    | Student
    |
    */

    indexes: [
      {
        name: "idx_students_userid",
        unique: true,
        fields: ["userid"],
      },

      {
        name: "idx_students_student_id",
        unique: true,
        fields: ["studentId"],
      },

      {
        name: "idx_students_email",
        unique: true,
        fields: ["email"],
      },

      {
        name: "idx_students_program_id",
        fields: ["programId"],
      },

      {
        name: "idx_students_curriculum_id",
        fields: ["curriculumId"],
      },

      {
        name: "idx_students_status",
        fields: ["status"],
      },

      {
        name: "idx_students_program_status",
        fields: ["programId", "status"],
      },
    ],

    /*
    |--------------------------------------------------------------------------
    | Hooks
    |--------------------------------------------------------------------------
    |
    | Normalize common text fields before inserting/updating records.
    |
    */

    hooks: {
      beforeValidate(student) {
        if (
          typeof student.firstName === "string"
        ) {
          student.firstName =
            student.firstName.trim();
        }

        if (
          typeof student.middleName === "string"
        ) {
          student.middleName =
            student.middleName.trim();
        }

        if (
          typeof student.lastName === "string"
        ) {
          student.lastName =
            student.lastName.trim();
        }

        if (
          typeof student.email === "string"
        ) {
          student.email =
            student.email
              .trim()
              .toLowerCase();
        }

        if (
          typeof student.studentId === "string"
        ) {
          student.studentId =
            student.studentId.trim().toUpperCase();
        }

        if (
          typeof student.phone === "string"
        ) {
          student.phone =
            student.phone.trim();
        }

        if (
          typeof student.address === "string"
        ) {
          student.address =
            student.address.trim();
        }
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Model Options
    |--------------------------------------------------------------------------
    */

    paranoid: false,

    underscored: false,
  }
);

module.exports = Student;
