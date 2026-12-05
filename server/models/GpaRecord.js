const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const GpaRecord = sequelize.define(
  "GpaRecord",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    studentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    academicTermId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    totalCreditHours: {
      type: DataTypes.DECIMAL(7, 2),
      allowNull: false,
      validate: { min: 0 },
    },
    totalGradePoints: {
      type: DataTypes.DECIMAL(9, 2),
      allowNull: false,
      validate: { min: 0 },
    },
    semesterGpa: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      validate: { min: 0, max: 4 },
    },
    previousCreditHours: {
      type: DataTypes.DECIMAL(7, 2),
      allowNull: false,
      defaultValue: 0,
      validate: { min: 0 },
    },
    previousGradePoints: {
      type: DataTypes.DECIMAL(9, 2),
      allowNull: false,
      defaultValue: 0,
      validate: { min: 0 },
    },
    cumulativeCreditHours: {
      type: DataTypes.DECIMAL(7, 2),
      allowNull: false,
      defaultValue: 0,
      validate: { min: 0 },
    },
    cumulativeGradePoints: {
      type: DataTypes.DECIMAL(9, 2),
      allowNull: false,
      defaultValue: 0,
      validate: { min: 0 },
    },
    cumulativeGpa: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      defaultValue: 0,
      validate: { min: 0, max: 4 },
    },
    generalCreditHoursSource: {
      type: DataTypes.DECIMAL(7, 2),
      allowNull: true,
    },
    remarks: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    recordedBy: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "gpa_records",
    timestamps: true,
    indexes: [
      {
        name: "idx_gpa_records_student_term",
        unique: true,
        fields: ["studentId", "academicTermId"],
      },
      { fields: ["academicTermId"] },
    ],
  }
);

module.exports = GpaRecord;
