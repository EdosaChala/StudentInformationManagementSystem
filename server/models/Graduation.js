const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Graduation = sequelize.define(
  "Graduation",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    studentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "students",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },

    curriculumId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "curricula",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },

    applicationDate: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    status: {
      type: DataTypes.ENUM(
        "APPLIED",
        "UNDER_REVIEW",
        "APPROVED",
        "REJECTED",
        "COMPLETED"
      ),
      allowNull: false,
      defaultValue: "APPLIED",
    },

    eligible: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    requiredCredits: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      defaultValue: 0,
    },

    earnedCredits: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      defaultValue: 0,
    },

    remainingCredits: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
      defaultValue: 0,
    },

    completionPercentage: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0,
    },

    missingCourses: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },

    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    approvedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "users",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
    },

    reviewedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    graduatedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "graduations",
    timestamps: true,
    indexes: [
      {
        fields: ["studentId"],
      },
      {
        fields: ["curriculumId"],
      },
      {
        fields: ["status"],
      },
      {
        fields: ["eligible"],
      },
    ],
  }
);

module.exports = Graduation;