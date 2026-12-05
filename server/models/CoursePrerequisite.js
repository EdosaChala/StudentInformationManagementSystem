
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CoursePrerequisite = sequelize.define(
  "CoursePrerequisite",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },

    courseId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      field: "courseId",

      references: {
        model: "courses",
        key: "id"
      },

      onUpdate: "CASCADE",
      onDelete: "CASCADE"
    },

    prerequisiteCourseId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      field: "prerequisiteCourseId",

      references: {
        model: "courses",
        key: "id"
      },

      onUpdate: "CASCADE",
      onDelete: "CASCADE"
    }
  },

  {
    tableName: "course_prerequisites",

    timestamps: true,

    indexes: [
      {
        unique: true,

        fields: [
          "courseId",
          "prerequisiteCourseId"
        ]
      }
    ]
  }
);

module.exports =
  CoursePrerequisite;
