const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Message = sequelize.define(
  "Message",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    senderId: { type: DataTypes.INTEGER, allowNull: false },
    recipientId: { type: DataTypes.INTEGER, allowNull: false },
    subject: {
      type: DataTypes.STRING(180),
      allowNull: false,
      validate: { notEmpty: { msg: "A message subject is required." }, len: [1, 180] },
    },
    body: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: { notEmpty: { msg: "A message body is required." }, len: [1, 5000] },
    },
    isRead: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    readAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "messages",
    timestamps: true,
    indexes: [
      { fields: ["recipientId", "isRead", "createdAt"] },
      { fields: ["senderId", "createdAt"] },
    ],
  }
);

module.exports = Message;
