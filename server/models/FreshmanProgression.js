const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const FreshmanProgression = sequelize.define(
  "FreshmanProgression",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    studentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
      validate: {
        isInt: true,
        min: 1,
      },
    },
    aptitudeScore: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: {
        min: 0,
        max: 30,
      },
    },
    preferredDepartmentIds: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    aptitudeRecordedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    aptitudeRecordedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    preferencesSubmittedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    allocatedDepartmentId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    allocationRank: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    allocationCohortAcademicYear: {
      type: DataTypes.STRING(40),
      allowNull: true,
    },
    allocationRunAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "freshman_progressions",
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ["studentId"],
      },
    ],
  }
);

module.exports = FreshmanProgression;
