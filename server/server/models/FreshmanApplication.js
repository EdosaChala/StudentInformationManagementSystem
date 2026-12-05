const {
  DataTypes,
} = require("sequelize");

const sequelize = require("../config/database");

const FreshmanApplication =
  sequelize.define(
    "FreshmanApplication",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      applicationNumber: {
        type: DataTypes.STRING(40),
        allowNull: false,
        unique: true,
      },

      /*
      |--------------------------------------------------------------------------
      | PERSONAL INFORMATION
      |--------------------------------------------------------------------------
      */

      firstName: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },

      middleName: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },

      lastName: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },

      dateOfBirth: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      gender: {
        type: DataTypes.ENUM(
          "MALE",
          "FEMALE"
        ),
        allowNull: false,
      },

      phone: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },

      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },

      nationalId: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },

      /*
      |--------------------------------------------------------------------------
      | ACADEMIC INFORMATION
      |--------------------------------------------------------------------------
      */

      academicYear: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },

      stream: {
        type: DataTypes.ENUM(
          "NATURAL_SCIENCE"
        ),
        allowNull: false,
      },

      previousSchool: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },

      /*
      |--------------------------------------------------------------------------
      | ADDRESS
      |--------------------------------------------------------------------------
      */

      region: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },

      city: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },

      woreda: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },

      address: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      /*
      |--------------------------------------------------------------------------
      | EMERGENCY CONTACT
      |--------------------------------------------------------------------------
      */

      emergencyName: {
        type: DataTypes.STRING(200),
        allowNull: true,
      },

      emergencyPhone: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },

      /*
      |--------------------------------------------------------------------------
      | ACCOUNT SECURITY
      |--------------------------------------------------------------------------
      */

      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },

      termsAccepted: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },

      termsAcceptedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      /*
      |--------------------------------------------------------------------------
      | APPLICATION WORKFLOW
      |--------------------------------------------------------------------------
      */

      status: {
        type: DataTypes.ENUM(
          "PENDING",
          "APPROVED",
          "REJECTED",
          "ASSIGNED",
          "REGISTERED"
        ),
        allowNull: false,
        defaultValue: "PENDING",
      },

      submittedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },

      reviewedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },

      reviewedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },

      rejectionReason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },

    {
      tableName:
        "freshman_applications",

      timestamps: true,

      indexes: [
        {
          fields: ["applicationNumber"],
        },

        {
          fields: ["email"],
        },

        {
          fields: ["nationalId"],
        },

        {
          fields: ["status"],
        },

        {
          fields: ["academicYear"],
        },

        {
          fields: ["submittedAt"],
        },
      ],
    }
  );

module.exports =
  FreshmanApplication;
