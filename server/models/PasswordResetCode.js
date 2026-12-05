const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const PasswordResetCode = sequelize.define(
  "PasswordResetCode",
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

    codeHash: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },

    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },

    consumedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    attempts: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: "password_reset_codes",
    timestamps: true,
    indexes: [
      {
        name: "idx_password_reset_codes_user",
        fields: ["userId"],
      },
      {
        name: "idx_password_reset_codes_hash",
        fields: ["codeHash"],
      },
      {
        name: "idx_password_reset_codes_expiry",
        fields: ["expiresAt"],
      },
    ],
  }
);

module.exports = PasswordResetCode;
