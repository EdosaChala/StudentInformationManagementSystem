const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Notification =
  sequelize.define(
    "Notification",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      type: {
        type: DataTypes.ENUM(
          "REGISTRATION",
          "GRADE",
          "COURSE_SLIP",
          "RETURNED_GRADE",
          "APPROVAL",
          "SYSTEM"
        ),

        allowNull: false,

        defaultValue: "SYSTEM",
      },

      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },

      message: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      link: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },

      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,

        defaultValue: null,
      },

      isRead: {
        type: DataTypes.BOOLEAN,
        allowNull: false,

        defaultValue: false,
      },

      readAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },

    {
      tableName:
        "Notifications",

      timestamps: true,

      indexes: [
        {
          fields: [
            "userId",
          ],
        },

        {
          fields: [
            "type",
          ],
        },

        {
          fields: [
            "isRead",
          ],
        },

        {
          fields: [
            "userId",
            "isRead",
          ],
        },
      ],
    }
  );

module.exports =
  Notification;