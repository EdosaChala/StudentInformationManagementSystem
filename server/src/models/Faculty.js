const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Faculty = sequelize.define(
  "Faculty",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    staffId: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,
      field: "staff_id",
    },
    firstName: {
      type: DataTypes.STRING(80),
      allowNull: false,
      field: "first_name",
    },
    lastName: {
      type: DataTypes.STRING(80),
      allowNull: false,
      field: "last_name",
    },
    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
    },
    phone: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    academicRank: {
      type: DataTypes.ENUM(
        "Graduate Assistant",
        "Assistant Lecturer",
        "Lecturer",
        "Assistant Professor",
        "Associate Professor",
        "Professor"
      ),
      allowNull: false,
      defaultValue: "Lecturer",
      field: "academic_rank",
    },
    qualification: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    specialization: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    departmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "department_id",
    },
    status: {
      type: DataTypes.ENUM("active", "inactive", "on_leave"),
      allowNull: false,
      defaultValue: "active",
    },
  },
  {
    tableName: "faculty",
    timestamps: true,
    underscored: true,
  }
);

module.exports = Faculty;