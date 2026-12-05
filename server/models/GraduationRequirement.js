
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const GraduationRequirement = sequelize.define(
  "GraduationRequirement",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    courseId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
      references: {
        model: "courses",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },

    minimumGradePoints: {
      type: DataTypes.DECIMAL(3, 2),
      allowNull: false,
      defaultValue: 2.0,
    },

    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "graduation_requirements",
    timestamps: true,
  }
);

module.exports = GraduationRequirement;
