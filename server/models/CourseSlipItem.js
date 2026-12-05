const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CourseSlipItem =
  sequelize.define(
    "CourseSlipItem",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      courseSlipId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      courseId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      sequenceNo: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },

      courseCode: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },

      courseName: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },

      creditHours: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
      },

      lectureHours: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0,
      },

      labHours: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0,
      },

      tutorialHours: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0,
      },

      hsHours: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 0,
      },

      category: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },

      option: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },

      remark: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
    },

    {
      tableName:
        "CourseSlipItems",

      timestamps: true,

      indexes: [
        {
          fields: [
            "courseSlipId",
          ],
        },

        {
          fields: [
            "courseId",
          ],
        },

        {
          unique: true,

          fields: [
            "courseSlipId",
            "courseId",
          ],
        },
      ],
    }
  );

module.exports =
  CourseSlipItem;