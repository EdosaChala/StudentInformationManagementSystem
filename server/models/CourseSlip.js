const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CourseSlip =
  sequelize.define(
    "CourseSlip",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      batchId: {
        type: DataTypes.INTEGER,
        allowNull: false,

        validate: {
          isInt: {
            msg:
              "Batch ID must be a valid integer.",
          },
        },
      },

      studentId: {
        type: DataTypes.INTEGER,
        allowNull: false,

        validate: {
          isInt: {
            msg:
              "Student ID must be a valid integer.",
          },
        },
      },

      status: {
        type: DataTypes.ENUM(
          "GENERATED",
          "SENT",
          "VIEWED",
          "DOWNLOADED"
        ),

        allowNull: false,

        defaultValue:
          "GENERATED",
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

      viewedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      downloadedAt: {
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
        "CourseSlips",

      timestamps: true,

      indexes: [
        {
          unique: true,

          fields: [
            "batchId",
            "studentId",
          ],
        },

        {
          fields: [
            "studentId",
          ],
        },

        {
          fields: [
            "batchId",
          ],
        },

        {
          fields: [
            "status",
          ],
        },
      ],
    }
  );

module.exports =
  CourseSlip;