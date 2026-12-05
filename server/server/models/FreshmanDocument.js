const {
  DataTypes,
} = require("sequelize");

const sequelize = require("../config/database");

const FreshmanDocument =
  sequelize.define(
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

        references: {
          model:
            "freshman_applications",
          key: "id",
        },

        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },

      documentType: {
        type: DataTypes.ENUM(
          "GRADE8",
          "GRADE9",
          "GRADE10",
          "GRADE11",
          "GRADE12",
          "NATIONAL_EXAM"
        ),
        allowNull: false,
      },

      originalName: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },

      storedName: {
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

      uploadedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },

    {
      tableName:
        "freshman_documents",

      timestamps: true,

      indexes: [
        {
          fields: ["applicationId"],
        },

        {
          fields: ["documentType"],
        },

        {
          unique: true,
          fields: [
            "applicationId",
            "documentType",
          ],
        },
      ],
    }
  );

module.exports =
  FreshmanDocument;