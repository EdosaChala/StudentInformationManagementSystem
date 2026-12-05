const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CourseSlipBatch =
  sequelize.define(
    "CourseSlipBatch",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      departmentId: {
        type: DataTypes.INTEGER,
        allowNull: false,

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

      academicTermId: {
        type: DataTypes.INTEGER,
        allowNull: false,

        validate: {
          isInt: {
            msg:
              "Academic term ID must be a valid integer.",
          },

          min: {
            args: [1],
            msg:
              "Academic term ID must be greater than zero.",
          },
        },
      },

      yearLevel: {
        type: DataTypes.INTEGER,
        allowNull: false,

        validate: {
          isInt: {
            msg:
              "Year level must be a whole number.",
          },

          min: {
            args: [1],
            msg:
              "Year level must be at least 1.",
          },

          max: {
            args: [10],
            msg:
              "Year level cannot exceed 10.",
          },
        },
      },

      generalCreditHours: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,

        validate: {
          isInt: {
            msg: "General credit hours must be a whole number.",
          },
          min: {
            args: [1],
            msg: "General credit hours must be greater than zero.",
          },
        },
      },

      generatedBy: {
        type: DataTypes.INTEGER,
        allowNull: false,

        validate: {
          isInt: {
            msg:
              "Generated-by user ID must be valid.",
          },
        },
      },

      status: {
        type: DataTypes.ENUM(
          "GENERATED",
          "SENT",
          "CANCELLED"
        ),

        allowNull: false,

        defaultValue: "GENERATED",
      },

      studentCount: {
        type: DataTypes.INTEGER,
        allowNull: false,

        defaultValue: 0,

        validate: {
          min: {
            args: [0],
            msg:
              "Student count cannot be negative.",
          },
        },
      },

      totalCourseCount: {
        type: DataTypes.INTEGER,
        allowNull: false,

        defaultValue: 0,

        validate: {
          min: {
            args: [0],
            msg:
              "Course count cannot be negative.",
          },
        },
      },

      generatedAt: {
        type: DataTypes.DATE,
        allowNull: false,

        defaultValue:
          DataTypes.NOW,
      },

      sentAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },

    {
      tableName:
        "CourseSlipBatches",

      timestamps: true,

      indexes: [
        {
          fields: [
            "departmentId",
          ],
        },

        {
          fields: [
            "academicTermId",
          ],
        },

        {
          fields: [
            "yearLevel",
          ],
        },

        {
          fields: [
            "status",
          ],
        },

        {
          fields: [
            "departmentId",
            "academicTermId",
            "yearLevel",
          ],
        },
      ],
    }
  );

module.exports =
  CourseSlipBatch;
