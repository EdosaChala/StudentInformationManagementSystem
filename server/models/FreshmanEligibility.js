const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { isValidFAN } = require("../utils/ethiopianValidation");

const FreshmanEligibility = sequelize.define(
  "FreshmanEligibility",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    /*
    |--------------------------------------------------------------------------
    | University Student ID
    |--------------------------------------------------------------------------
    | Example:
    | MAU-2026-00001
    |
    | This is reserved from the official CSV alphabetical sequence.
    | It becomes visible to the student after application approval.
    |--------------------------------------------------------------------------
    */
    studentId: {
      type: DataTypes.STRING(30),
      allowNull: true,
      unique: true,
    },

    /*
    |--------------------------------------------------------------------------
    | National ID
    |--------------------------------------------------------------------------
    */
    nationalId: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      validate: {
        isFAN(value) {
          if (!isValidFAN(value)) {
            throw new Error("FAN must contain exactly 12 digits.");
          }
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Official Student Information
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
      type: DataTypes.STRING(30),
      allowNull: false,
    },

    /*
    |--------------------------------------------------------------------------
    | Academic Information
    |--------------------------------------------------------------------------
    */
    academicYear: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },

    stream: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    previousSchool: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },

    /*
    |--------------------------------------------------------------------------
    | Address
    |--------------------------------------------------------------------------
    */
    region: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    city: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    woreda: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },

    /*
    |--------------------------------------------------------------------------
    | Registration Status
    |--------------------------------------------------------------------------
    */
    registrationStatus: {
      type: DataTypes.ENUM(
        "ELIGIBLE",
        "REGISTERED",
        "BLOCKED"
      ),
      allowNull: false,
      defaultValue: "ELIGIBLE",
    },

    /*
    |--------------------------------------------------------------------------
    | Registration Tracking
    |--------------------------------------------------------------------------
    */
    registeredAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    importedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    importedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    lastUpdatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    tableName: "freshman_eligibilities",
    timestamps: true,

    indexes: [
      {
        fields: ["nationalId"],
      },
    
      {
        fields: ["registrationStatus"],
      },
      {
        fields: ["academicYear"],
      },
      {
        fields: ["stream"],
      },
    ],
  }
);

module.exports = FreshmanEligibility;
