const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const FacultyCourse = sequelize.define(
  "FacultyCourse",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    facultyId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "faculty_id",
    },
    courseId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "course_id",
    },
    semester: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    academicYear: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: "academic_year",
    },
    section: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
  },
  {
    tableName: "faculty_courses",
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: [
          "faculty_id",
          "course_id",
          "semester",
          "academic_year",
          "section",
        ],
      },
    ],
  }
);

module.exports = FacultyCourse;