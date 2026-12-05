const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const DepartmentSetting = sequelize.define(
  "DepartmentSetting",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    departmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
      validate: {
        isInt: {
          msg: "Department ID must be a whole number.",
        },
        min: {
          args: [1],
          msg: "Department ID must be greater than zero.",
        },
      },
    },

    minimumPassingGrade: {
      type: DataTypes.DECIMAL(4, 2),
      allowNull: false,
      defaultValue: 2.0,
      validate: {
        isDecimal: {
          msg: "Minimum passing grade must be a decimal number.",
        },
        min: {
          args: [0],
          msg: "Minimum passing grade cannot be negative.",
        },
        max: {
          args: [4],
          msg: "Minimum passing grade cannot exceed 4.00.",
        },
      },
    },

    gradingScale: {
      type: DataTypes.ENUM(
        "STANDARD_4_POINT",
        "CUSTOM_4_POINT"
      ),
      allowNull: false,
      defaultValue: "STANDARD_4_POINT",
    },

    registrationPolicy: {
      type: DataTypes.ENUM(
        "TERM_CONTROLLED",
        "OPEN",
        "CLOSED"
      ),
      allowNull: false,
      defaultValue: "TERM_CONTROLLED",
    },

    remarks: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        len: {
          args: [0, 2000],
          msg: "Remarks cannot exceed 2000 characters.",
        },
      },
    },

    updatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        isInt: {
          msg: "Updated-by user ID must be a whole number.",
        },
      },
    },
  },
  {
    tableName: "department_settings",
    timestamps: true,

    indexes: [
      {
        unique: true,
        fields: ["departmentId"],
        name: "department_settings_department_unique",
      },
      {
        fields: ["updatedBy"],
        name: "department_settings_updatedby_idx",
      },
    ],
  }
);

module.exports = DepartmentSetting;