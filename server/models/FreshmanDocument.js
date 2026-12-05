const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const FreshmanDocument = sequelize.define(
  "FreshmanDocument",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    applicationId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    documentType: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    originalName: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },

    fileName: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },

    filePath: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    mimeType: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    fileSize: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    verified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    verifiedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    verifiedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    verificationNote: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    uploadedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "freshman_documents",
    timestamps: true,
  }
);

module.exports = FreshmanDocument;