const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { isValidGmailEmail } = require("../utils/emailValidation");
const {
  isValidEthiopianMobile,
  isValidFAN,
} = require("../utils/ethiopianValidation");

const FreshmanApplication = sequelize.define(
  "FreshmanApplication",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    userId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
applicationNumber: {
  type: DataTypes.STRING(50),
  allowNull: true,
  unique: true,
},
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
      type: DataTypes.ENUM("MALE", "FEMALE"),
      allowNull: false,
    },

    phone: {
      type: DataTypes.STRING(30),
      allowNull: false,
      validate: {
        isEthiopianMobile(value) {
          if (!isValidEthiopianMobile(value)) {
            throw new Error("Enter a valid Ethiopian mobile number (09XXXXXXXX, 07XXXXXXXX, +2519XXXXXXXX, or +2517XXXXXXXX).");
          }
        },
      },
    },

    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
      validate: {
        isGmailEmail(value) {
          if (!isValidGmailEmail(value)) {
            throw new Error(
              "Application email must be a valid Gmail address ending in @gmail.com."
            );
          }
        },
      },
    },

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

    address: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    emergencyName: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },

    emergencyPhone: {
      type: DataTypes.STRING(30),
      allowNull: false,
      validate: {
        isEthiopianMobile(value) {
          if (!isValidEthiopianMobile(value)) {
            throw new Error("Emergency contact must use a valid Ethiopian mobile number (09XXXXXXXX, 07XXXXXXXX, +2519XXXXXXXX, or +2517XXXXXXXX).");
          }
        },
      },
    },

    status: {
      type: DataTypes.ENUM(
        "Pending",
        "Approved",
        "Rejected"
      ),
      allowNull: false,
      defaultValue: "Pending",
    },

    rejectionReason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    reviewedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    reviewedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    termsAccepted: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    submittedAt: {
  type: DataTypes.DATE,
  allowNull: false,
  defaultValue: DataTypes.NOW,
},

    isLateRegistration: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    daysLate: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },

    penaltyAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },

    penaltyStatus: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "UNPAID",
    },
  },
  {
    tableName: "freshman_applications",
    timestamps: true,
  }
);

module.exports = FreshmanApplication;
