
const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AuditLog = sequelize.define(
  "AuditLog",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },

    userId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: "userId",
      references: {
        model: "users",
        key: "id"
      },
      onUpdate: "CASCADE",
      onDelete: "SET NULL"
    },

    role: {
      type: DataTypes.STRING(50),
      allowNull: true
    },

    action: {
      type: DataTypes.STRING(50),
      allowNull: false
    },

    entityType: {
      type: DataTypes.STRING(50),
      allowNull: false
    },

    entityId: {
      type: DataTypes.STRING(100),
      allowNull: true
    },

    description: {
      type: DataTypes.STRING(500),
      allowNull: false
    },

    method: {
      type: DataTypes.STRING(10),
      allowNull: false
    },

    endpoint: {
      type: DataTypes.STRING(500),
      allowNull: false
    },

    statusCode: {
      type: DataTypes.INTEGER,
      allowNull: true
    },

    ipAddress: {
      type: DataTypes.STRING(100),
      allowNull: true
    }
  },
  {
    tableName: "audit_logs",
    timestamps: true
  }
);

module.exports = AuditLog;
