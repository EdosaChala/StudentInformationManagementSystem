const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { isValidGmailEmail } = require("../utils/emailValidation");

const User = sequelize.define(
  "User",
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
          msg:
            "First name must be between 2 and 100 characters.",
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
          msg:
            "Last name must be between 2 and 100 characters.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Email
    |--------------------------------------------------------------------------
    */

    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,

      validate: {
        notEmpty: {
          msg: "Email address is required.",
        },

        isGmailEmail(value) {
          if (!isValidGmailEmail(value)) {
            throw new Error(
              "Please provide a valid Gmail address ending in @gmail.com."
            );
          }
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Password
    |--------------------------------------------------------------------------
    */

    password: {
      type: DataTypes.STRING(255),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Password is required.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Role
    |--------------------------------------------------------------------------
    */

    role: {
      type: DataTypes.ENUM(
        "ADMIN",
        "REGISTRAR",
        "DEPARTMENT_HEAD",
        "LECTURE",
        "STUDENT",
        "COLLEAGUE_DEAN"
      ),

      allowNull: false,

      defaultValue: "STUDENT",
    },

    /*
    |--------------------------------------------------------------------------
    | Department
    |--------------------------------------------------------------------------
    */

    departmentId: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg:
            "Department ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Department ID must be greater than zero.",
        },
      },
    },

    collegeId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        isInt: { msg: "College ID must be a valid integer." },
        min: { args: [1], msg: "College ID must be greater than zero." },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Faculty-Specific Fields
    |--------------------------------------------------------------------------
    |
    | Faculty metadata. staffId is retained for directly created
    | DEPARTMENT_HEAD accounts so the College workflow can safely return
    | them to LECTURE; the other fields remain nullable.
    |
    | The unique index on staffId is created manually via SQL,
    | NOT via Sequelize, to avoid sync conflicts.
    |
    */

    staffId: {
      type: DataTypes.STRING(30),
      allowNull: true,
      field: "staffId",
    },

    academicRank: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: "academicRank",
    },

    qualification: {
      type: DataTypes.STRING(150),
      allowNull: true,
      field: "qualification",
    },

    specialization: {
      type: DataTypes.STRING(150),
      allowNull: true,
      field: "specialization",
    },

    /*
    |--------------------------------------------------------------------------
    | Account Status
    |--------------------------------------------------------------------------
    */

    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,

      defaultValue: true,
    },
  },

  {
    /*
    |--------------------------------------------------------------------------
    | Database Configuration
    |--------------------------------------------------------------------------
    */

    tableName: "users",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    |
    | NOTE: The unique index on "staffId" is NOT defined here.
    | It is created manually via SQL in the database because
    | Sequelize tries to create indexes before columns during
    | sync(), which fails when the column does not yet exist.
    |
    */

    indexes: [
      {
        name: "idx_users_email",
        unique: true,
        fields: ["email"],
      },

      {
        name: "idx_users_role",
        fields: ["role"],
      },

      {
        name: "idx_users_department_id",
        fields: ["departmentId"],
      },

      {
        name: "idx_users_department_role",
        fields: [
          "departmentId",
          "role",
        ],
      },

      {
        name: "idx_users_active",
        fields: ["isActive"],
      },
    ],

    /*
    |--------------------------------------------------------------------------
    | Default Query Scope
    |--------------------------------------------------------------------------
    */

    defaultScope: {
      order: [
        ["firstName", "ASC"],
        ["lastName", "ASC"],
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
          isActive: true,
        },
      },

      faculty: {
        where: {
          role: "LECTURE",
          isActive: true,
        },
      },

      departmentHeads: {
        where: {
          role: "DEPARTMENT_HEAD",
          isActive: true,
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
            isActive: true,
          },
        };
      },

      facultyByDepartment(departmentId) {
        return {
          where: {
            departmentId,
            role: "LECTURE",
            isActive: true,
          },
        };
      },

      departmentHeadsByDepartment(
        departmentId
      ) {
        return {
          where: {
            departmentId,
            role: "DEPARTMENT_HEAD",
            isActive: true,
          },
        };
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Hooks
    |--------------------------------------------------------------------------
    */

    hooks: {
      beforeValidate(user) {
        if (
          typeof user.firstName === "string"
        ) {
          user.firstName =
            user.firstName.trim();
        }

        if (
          typeof user.middleName === "string"
        ) {
          user.middleName =
            user.middleName.trim();
        }

        if (
          typeof user.lastName === "string"
        ) {
          user.lastName =
            user.lastName.trim();
        }

        if (
          typeof user.email === "string"
        ) {
          user.email =
            user.email
              .trim()
              .toLowerCase();
        }

        if (
          typeof user.role === "string"
        ) {
          user.role =
            user.role
              .trim()
              .toUpperCase();
        }

        if (
          typeof user.staffId === "string"
        ) {
          const trimmed = user.staffId.trim();
          user.staffId = trimmed || null;
        }

        if (
          typeof user.academicRank === "string"
        ) {
          const trimmed = user.academicRank.trim();
          user.academicRank = trimmed || null;
        }

        if (
          typeof user.qualification === "string"
        ) {
          const trimmed = user.qualification.trim();
          user.qualification = trimmed || null;
        }

        if (
          typeof user.specialization === "string"
        ) {
          const trimmed = user.specialization.trim();
          user.specialization = trimmed || null;
        }
      },

      beforeSave(user) {
        const departmentRequiredRoles = [
          "LECTURE",
          "DEPARTMENT_HEAD",
        ];

        if (
          departmentRequiredRoles.includes(
            user.role
          ) &&
          !user.departmentId
        ) {
          throw new Error(
            `${user.role} user must be assigned to a department.`
          );
        }
      },
    },
  }
);

module.exports = User;
