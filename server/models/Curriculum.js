const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Curriculum = sequelize.define(
  "Curriculum",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    programId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    name: {
      type: DataTypes.STRING(200),
      allowNull: false,

      validate: {
        notEmpty: true,
      },
    },

    version: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "1.0",

      validate: {
        notEmpty: true,
      },
    },

    effectiveYear: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: true,
        min: 2000,
        max: 3000,
      },
    },

    totalCredits: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      defaultValue: 0,

      validate: {
        min: 0,
      },
    },

    minimumGraduationCredits: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      defaultValue: 0,

      validate: {
        min: 0,
      },
    },

    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM(
        "DRAFT",
        "ACTIVE",
        "ARCHIVED"
      ),
      allowNull: false,
      defaultValue: "DRAFT",
    },
  },
  {
    tableName: "curricula",

    timestamps: true,

    indexes: [
      {
        unique: true,

        fields: [
          "programId",
          "version",
        ],
      },

      {
        fields: ["programId"],
      },

      {
        fields: ["effectiveYear"],
      },

      {
        fields: ["status"],
      },
    ],
  }
);

module.exports = Curriculum;