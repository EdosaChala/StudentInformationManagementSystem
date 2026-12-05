const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { isValidGmailEmail } = require("../utils/emailValidation");
const { isValidEthiopianContactPhone } = require("../utils/ethiopianValidation");

const Department = sequelize.define(
  "Department",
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
    | College
    |--------------------------------------------------------------------------
    |
    | Every department belongs to one college.
    |
    | College
    |   ↓
    | Department
    |
    */

    collegeId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg: "College ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg: "College ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Department Code
    |--------------------------------------------------------------------------
    |
    | Examples:
    |
    | SE
    | CS
    | IT
    | ECE
    |
    */

    code: {
      type: DataTypes.STRING(30),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Department code is required.",
        },

        len: {
          args: [2, 30],
          msg:
            "Department code must be between 2 and 30 characters.",
        },

        is: {
          args: /^[A-Za-z0-9_-]+$/i,
          msg:
            "Department code may contain only letters, numbers, underscores and hyphens.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Department Name
    |--------------------------------------------------------------------------
    */

    name: {
      type: DataTypes.STRING(150),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Department name is required.",
        },

        len: {
          args: [2, 150],
          msg:
            "Department name must be between 2 and 150 characters.",
        },
      },
    },

    program: {
      type: DataTypes.STRING(200),
      allowNull: true,
      validate: {
        len: {
          args: [0, 200],
          msg: "Department program must be at most 200 characters.",
        },
      },
    },
    durationYears: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 4,
      validate: {
        isInt: {
          msg: "Department duration must be a whole number of years.",
        },
        min: {
          args: [1],
          msg: "Department duration must be at least 1 year.",
        },
        max: {
          args: [10],
          msg: "Department duration cannot exceed 10 years.",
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
    | Department Head Display Name
    |--------------------------------------------------------------------------
    |
    | This field is retained for compatibility with your existing
    | database/application.
    |
    | The authenticated Department Head is identified through:
    |
    | users.departmentId
    | users.role = DEPARTMENT_HEAD
    |
    | We will use the User account for authorization rather than
    | trusting this text field.
    |
    */

    headName: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Office Information
    |--------------------------------------------------------------------------
    */

    officeLocation: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },

    phone: {
      type: DataTypes.STRING(50),
      allowNull: true,
      validate: {
        isEthiopianContactPhone(value) {
          if (value && !isValidEthiopianContactPhone(value)) {
            throw new Error("Enter a valid Ethiopian mobile or office landline number.");
          }
        },
      },
    },

    email: {
      type: DataTypes.STRING(150),
      allowNull: true,

      validate: {
        isGmailEmail(value) {
          if (
            value &&
            !isValidGmailEmail(value)
          ) {
            throw new Error(
              "Department email must be a valid Gmail address ending in @gmail.com."
            );
          }
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Department Status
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
    | Database Configuration
    |--------------------------------------------------------------------------
    */

    tableName: "departments",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    |
    | Department lookups are frequent during:
    |
    | Department Head authorization
    | Faculty authorization
    | Student filtering
    | Course filtering
    | Reporting
    |
    */

    indexes: [
      {
        name: "idx_departments_college_code",
        unique: true,

        fields: [
          "collegeId",
          "code",
        ],
      },

      {
        name: "idx_departments_college_id",
        fields: ["collegeId"],
      },

      {
        name: "idx_departments_status",
        fields: ["status"],
      },

      {
        name: "idx_departments_name",
        fields: ["name"],
      },
    ],

    /*
    |--------------------------------------------------------------------------
    | Default Scope
    |--------------------------------------------------------------------------
    */

    defaultScope: {
      order: [
        ["name", "ASC"],
      ],
    },

    /*
    |--------------------------------------------------------------------------
    | Useful Scopes
    |--------------------------------------------------------------------------
    */

    scopes: {
      active: {
        where: {
          status: "ACTIVE",
        },
      },

      inactive: {
        where: {
          status: "INACTIVE",
        },
      },

      byCollege(collegeId) {
        return {
          where: {
            collegeId,
          },
        };
      },

      activeByCollege(collegeId) {
        return {
          where: {
            collegeId,
            status: "ACTIVE",
          },
        };
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Hooks
    |--------------------------------------------------------------------------
    |
    | Normalize text before it is persisted.
    |
    */

    hooks: {
      beforeValidate(department) {
        /*
        * Department code
        */

        if (
          typeof department.code === "string"
        ) {
          department.code =
            department.code
              .trim()
              .toUpperCase();
        }

        /*
        * Department name
        */

        if (
          typeof department.name === "string"
        ) {
          department.name =
            department.name.trim();
        }

        /*
        * Description
        */

        if (
          typeof department.description ===
            "string"
        ) {
          const value =
            department.description.trim();

          department.description =
            value || null;
        }

        /*
        * Head display name
        */

        if (
          typeof department.headName ===
            "string"
        ) {
          const value =
            department.headName.trim();

          department.headName =
            value || null;
        }

        /*
        * Office
        */

        if (
          typeof department.officeLocation ===
            "string"
        ) {
          const value =
            department.officeLocation.trim();

          department.officeLocation =
            value || null;
        }

        /*
        * Phone
        */

        if (
          typeof department.phone === "string"
        ) {
          const value =
            department.phone.trim();

          department.phone =
            value || null;
        }

        /*
        * Email
        */

        if (
          typeof department.email === "string"
        ) {
          const value =
            department.email
              .trim()
              .toLowerCase();

          department.email =
            value || null;
        }
      },
    },
  }
);

module.exports = Department;
