const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const FreshmanDepartmentCapacity = sequelize.define(
  "FreshmanDepartmentCapacity",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    departmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { isInt: true, min: 1 },
    },
    cohortAcademicYear: {
      type: DataTypes.STRING(40),
      allowNull: false,
      validate: { notEmpty: true, len: [1, 40] },
    },
    capacity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { isInt: true, min: 0 },
    },
    updatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    tableName: "freshman_department_capacities",
    timestamps: true,
    indexes: [
      {
        // PostgreSQL truncates identifiers to 63 bytes. Keep this equal to
        // the name of the existing index created from Sequelize's old name.
        name: "freshman_department_capacities_department_id_cohort_academic_ye",
        unique: true,
        fields: ["departmentId", "cohortAcademicYear"],
      },
    ],
  }
);

module.exports = FreshmanDepartmentCapacity;
