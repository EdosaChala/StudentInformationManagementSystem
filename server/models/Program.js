const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Program = sequelize.define(
  "Program",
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
    | Department
    |--------------------------------------------------------------------------
    |
    | Every academic program belongs to exactly one department.
    |
    | Example:
    |
    | College
    |   └── Department
    |         └── Program
    |
    | Department Head access will be resolved through this relationship.
    |
    */

    departmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg: "Department ID must be a valid integer.",
        },
        min: {
          args: [1],
          msg: "Department ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Program Code
    |--------------------------------------------------------------------------
    |
    | Example:
    |   BSE
    |   BCS
    |   BEE
    |
    */

    code: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,

      validate: {
        notEmpty: {
          msg: "Program code is required.",
        },

        len: {
          args: [2, 30],
          msg: "Program code must be between 2 and 30 characters.",
        },

        is: {
          args: /^[A-Za-z0-9_-]+$/i,
          msg:
            "Program code may contain only letters, numbers, underscores and hyphens.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Program Name
    |--------------------------------------------------------------------------
    */

    name: {
      type: DataTypes.STRING(200),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Program name is required.",
        },

        len: {
          args: [2, 200],
          msg: "Program name must be between 2 and 200 characters.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Degree Level
    |--------------------------------------------------------------------------
    */

    degreeLevel: {
      type: DataTypes.ENUM(
        "DIPLOMA",
        "BACHELOR",
        "MASTER",
        "PHD"
      ),

      allowNull: false,

      defaultValue: "BACHELOR",
    },

    /*
    |--------------------------------------------------------------------------
    | Program Duration
    |--------------------------------------------------------------------------
    */

    durationYears: {
      type: DataTypes.INTEGER,

      allowNull: false,

      defaultValue: 4,

      validate: {
        isInt: {
          msg: "Program duration must be a whole number.",
        },

        min: {
          args: [1],
          msg: "Program duration must be at least 1 year.",
        },

        max: {
          args: [10],
          msg: "Program duration cannot exceed 10 years.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Language of Instruction
    |--------------------------------------------------------------------------
    */

    languageOfInstruction: {
      type: DataTypes.STRING(50),

      allowNull: false,

      defaultValue: "English",

      validate: {
        notEmpty: {
          msg: "Language of instruction is required.",
        },

        len: {
          args: [2, 50],
          msg:
            "Language of instruction must be between 2 and 50 characters.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Description
    |--------------------------------------------------------------------------
    */

    description: {
      type: DataTypes.TEXT,

      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Accreditation Status
    |--------------------------------------------------------------------------
    */

    accreditationStatus: {
      type: DataTypes.ENUM(
        "ACCREDITED",
        "PENDING",
        "NOT_ACCREDITED"
      ),

      allowNull: false,

      defaultValue: "PENDING",
    },

    /*
    |--------------------------------------------------------------------------
    | Program Status
    |--------------------------------------------------------------------------
    */

    status: {
      type: DataTypes.ENUM(
        "ACTIVE",
        "INACTIVE"
      ),

      allowNull: false,

      defaultValue: "ACTIVE",
    },
  },

  {
    /*
    |--------------------------------------------------------------------------
    | Database Table
    |--------------------------------------------------------------------------
    */

    tableName: "programs",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    |
    | Department filtering is very important because:
    |
    | Department Head
    | Faculty
    | Registrar
    |
    | frequently need department-scoped queries.
    |
    */

    indexes: [
      {
        name: "idx_programs_department_id",
        fields: ["departmentId"],
      },

      {
        name: "idx_programs_status",
        fields: ["status"],
      },

      {
        name: "idx_programs_degree_level",
        fields: ["degreeLevel"],
      },

      {
        name: "idx_programs_department_status",
        fields: [
          "departmentId",
          "status",
        ],
      },

      {
        name: "idx_programs_code",
        unique: true,
        fields: ["code"],
      },
    ],

    /*
    |--------------------------------------------------------------------------
    | Model Hooks
    |--------------------------------------------------------------------------
    |
    | Normalize text before database validation.
    |
    */

    hooks: {
      beforeValidate(program) {
        if (
          typeof program.code === "string"
        ) {
          program.code =
            program.code
              .trim()
              .toUpperCase();
        }

        if (
          typeof program.name === "string"
        ) {
          program.name =
            program.name.trim();
        }

        if (
          typeof program.languageOfInstruction ===
            "string"
        ) {
          program.languageOfInstruction =
            program.languageOfInstruction.trim();
        }

        if (
          typeof program.description ===
            "string"
        ) {
          const description =
            program.description.trim();

          program.description =
            description || null;
        }
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Query Configuration
    |--------------------------------------------------------------------------
    */

    defaultScope: {
      order: [
        ["name", "ASC"],
      ],
    },

    scopes: {
      active: {
        where: {
          status: "ACTIVE",
        },
      },

      accredited: {
        where: {
          accreditationStatus:
            "ACCREDITED",
        },
      },

      byDepartment(departmentId) {
        return {
          where: {
            departmentId,
          },
        };
      },

      activeByDepartment(departmentId) {
        return {
          where: {
            departmentId,
            status: "ACTIVE",
          },
        };
      },
    },
  }
);

module.exports = Program;