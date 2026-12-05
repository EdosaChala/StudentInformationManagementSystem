const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { isValidGmailEmail } = require("../utils/emailValidation");
const { isValidEthiopianContactPhone } = require("../utils/ethiopianValidation");

const College = sequelize.define(
  "College",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true,
        len: [2, 20],
      },
    },

    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },

    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    deanName: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },

    officeLocation: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },

    phone: {
      type: DataTypes.STRING(50),
      allowNull: true,
      validate: {
        isEthiopianContactPhone(value) {
          if (value && !isValidEthiopianContactPhone(value)) {
            throw new Error("Enter a valid Ethiopian mobile or office landline number.");
          }
        },
      },
    },

    email: {
      type: DataTypes.STRING(150),
      allowNull: true,
      validate: {
        isGmailEmail(value) {
          if (value && !isValidGmailEmail(value)) {
            throw new Error(
              "College email must be a valid Gmail address ending in @gmail.com."
            );
          }
        },
      },
    },

    status: {
      type: DataTypes.ENUM(
        "ACTIVE",
        "INACTIVE"
      ),
      allowNull: false,
      defaultValue: "ACTIVE",
    },
  },
  {
    tableName: "colleges",
    timestamps: true,

    indexes: [
      {
        unique: true,
        fields: ["code"],
      },

      {
        fields: ["status"],
      },
    ],
  }
);

module.exports = College;
