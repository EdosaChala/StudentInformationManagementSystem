const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SemesterRegistration = sequelize.define(
  "SemesterRegistration",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    studentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        isInt: { msg: "Student record ID must be a valid integer." },
        min: { args: [1], msg: "Student record ID must be greater than zero." },
      },
    },
    academicTermId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        isInt: { msg: "Academic term ID must be a valid integer." },
        min: { args: [1], msg: "Academic term ID must be greater than zero." },
      },
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "REGISTERED",
      validate: {
        isIn: { args: [["REGISTERED"]], msg: "Invalid semester registration status." },
      },
    },
    registeredAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "semester_registrations",
    timestamps: true,
    indexes: [
      {
        name: "uq_semester_registrations_student_term",
        unique: true,
        fields: ["studentId", "academicTermId"],
      },
      {
        name: "idx_semester_registrations_term_status",
        fields: ["academicTermId", "status"],
      },
    ],
  }
);

module.exports = SemesterRegistration;
