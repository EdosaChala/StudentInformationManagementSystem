const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const {
  Op,
} = require("sequelize");

const sequelize = require("../config/database");

const FreshmanApplication =
  require("../models/FreshmanApplication");
const FreshmanApplication =
  require("./server/models/FreshmanApplication");

const FreshmanDocument =
  require("./server/models/FreshmanDocument");
const FreshmanDocument =
  require("../models/FreshmanDocument");

const User =
  require("../models/User");

const Notification =
  require("../models/Notification");

const REQUIRED_DOCUMENTS = [
  "grade8",
  "grade9",
  "grade10",
  "grade11",
  "grade12",
  "nationalExam",
];

const DOCUMENT_TYPES = {
  grade8: "GRADE8",
  grade9: "GRADE9",
  grade10: "GRADE10",
  grade11: "GRADE11",
  grade12: "GRADE12",
  nationalExam: "NATIONAL_EXAM",
};

function normalizeText(value) {
  if (
    value === undefined ||
    value === null
  ) {
    return "";
  }

  return String(value).trim();
}

function normalizeEmail(value) {
  return normalizeText(value).toLowerCase();
}

function normalizeNationalId(value) {
  return normalizeText(value)
    .toUpperCase();
}

function normalizeBoolean(value) {
  if (typeof value === "boolean") {
    return value;
  }

  const normalized =
    normalizeText(value).toLowerCase();

  return (
    normalized === "true" ||
    normalized === "1" ||
    normalized === "yes" ||
    normalized === "on"
  );
}

function validateDateOfBirth(
  dateOfBirth
) {
  if (!dateOfBirth) {
    throw new Error(
      "Date of birth is required."
    );
  }

  const date = new Date(
    `${dateOfBirth}T00:00:00`
  );

  if (
    Number.isNaN(date.getTime())
  ) {
    throw new Error(
      "Invalid date of birth."
    );
  }

  const today = new Date();

  today.setHours(0, 0, 0, 0);

  if (date > today) {
    throw new Error(
      "Date of birth cannot be in the future."
    );
  }

  return dateOfBirth;
}

function validateEmail(email) {
  const emailPattern =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(email)) {
    throw new Error(
      "Please provide a valid email address."
    );
  }
}

function validatePhone(phone) {
  if (phone.length < 7) {
    throw new Error(
      "Please provide a valid phone number."
    );
  }
}

function validateAcademicYear(
  academicYear
) {
  if (
    !/^\d{4}\/\d{2}$/.test(
      academicYear
    )
  ) {
    throw new Error(
      "Academic year must use the format YYYY/YY."
    );
  }
}

function generateApplicationNumber() {
  const datePart =
    new Date()
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, "");

  const randomPart =
    crypto
      .randomBytes(5)
      .toString("hex")
      .toUpperCase();

  return `FA-${datePart}-${randomPart}`;
}

async function createUniqueApplicationNumber(
  transaction
) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const applicationNumber =
      generateApplicationNumber();

    const existing =
      await FreshmanApplication.findOne({
        where: {
          applicationNumber,
        },
        transaction,
      });

    if (!existing) {
      return applicationNumber;
    }
  }

  throw new Error(
    "Unable to generate a unique application number. Please try again."
  );
}

function getUploadedFile(
  files,
  fieldName
) {
  const field =
    files?.[fieldName];

  return Array.isArray(field)
    ? field[0]
    : null;
}

function validateDocuments(files) {
  const missingDocuments = [];

  for (const fieldName of REQUIRED_DOCUMENTS) {
    const file = getUploadedFile(
      files,
      fieldName
    );

    if (!file) {
      missingDocuments.push(
        fieldName
      );
    }
  }

  if (missingDocuments.length) {
    throw new Error(
      `The following required documents are missing: ${missingDocuments.join(
        ", "
      )}.`
    );
  }
}

async function createFreshmanApplication(
  payload
) {
  const {
    firstName,
    middleName,
    lastName,
    dateOfBirth,
    gender,
    phone,
    email,
    nationalId,
    academicYear,
    stream,
    previousSchool,
    region,
    city,
    woreda,
    address,
    emergencyName,
    emergencyPhone,
    password,
    confirmPassword,
    terms,
    files,
  } = payload;

  /*
  |--------------------------------------------------------------------------
  | NORMALIZE
  |--------------------------------------------------------------------------
  */

  const normalizedFirstName =
    normalizeText(firstName);

  const normalizedMiddleName =
    normalizeText(middleName);

  const normalizedLastName =
    normalizeText(lastName);

  const normalizedPhone =
    normalizeText(phone);

  const normalizedEmail =
    normalizeEmail(email);

  const normalizedNationalId =
    normalizeNationalId(nationalId);

  const normalizedAcademicYear =
    normalizeText(academicYear);

  const normalizedStream =
    normalizeText(stream)
      .toUpperCase();

  const normalizedPreviousSchool =
    normalizeText(previousSchool);

  const normalizedRegion =
    normalizeText(region);

  const normalizedCity =
    normalizeText(city);

  const normalizedWoreda =
    normalizeText(woreda);

  const normalizedAddress =
    normalizeText(address);

  const normalizedEmergencyName =
    normalizeText(emergencyName);

  const normalizedEmergencyPhone =
    normalizeText(emergencyPhone);

  const normalizedPassword =
    String(password || "");

  const normalizedConfirmPassword =
    String(confirmPassword || "");

  /*
  |--------------------------------------------------------------------------
  | VALIDATE
  |--------------------------------------------------------------------------
  */

  if (
    !normalizedFirstName ||
    !normalizedMiddleName ||
    !normalizedLastName
  ) {
    throw new Error(
      "First name, middle name and last name are required."
    );
  }

  if (!normalizedEmail) {
    throw new Error(
      "Email address is required."
    );
  }

  validateEmail(
    normalizedEmail
  );

  if (!normalizedPhone) {
    throw new Error(
      "Phone number is required."
    );
  }

  validatePhone(
    normalizedPhone
  );

  if (!normalizedNationalId) {
    throw new Error(
      "National ID / FIN number is required."
    );
  }

  if (!normalizedAcademicYear) {
    throw new Error(
      "Academic year is required."
    );
  }

  validateAcademicYear(
    normalizedAcademicYear
  );

  if (
    ![
      "NATURAL_SCIENCE",
    ].includes(normalizedStream)
  ) {
    throw new Error(
      "Please select a valid stream."
    );
  }

  if (!normalizedPreviousSchool) {
    throw new Error(
      "Previous school is required."
    );
  }

  if (
    !["MALE", "FEMALE"].includes(
      normalizeText(gender).toUpperCase()
    )
  ) {
    throw new Error(
      "Please select a valid gender."
    );
  }

  const normalizedGender =
    normalizeText(gender).toUpperCase();

  const normalizedDateOfBirth =
    validateDateOfBirth(
      normalizeText(dateOfBirth)
    );

  if (!normalizedPassword) {
    throw new Error(
      "Password is required."
    );
  }

  if (
    normalizedPassword.length < 8
  ) {
    throw new Error(
      "Password must contain at least 8 characters."
    );
  }

  if (
    normalizedPassword.length > 72
  ) {
    throw new Error(
      "Password must not exceed 72 characters."
    );
  }

  if (
    normalizedPassword !==
    normalizedConfirmPassword
  ) {
    throw new Error(
      "Passwords do not match."
    );
  }

  if (!normalizeBoolean(terms)) {
    throw new Error(
      "You must accept the registration terms."
    );
  }

  validateDocuments(files);

  /*
  |--------------------------------------------------------------------------
  | TRANSACTION
  |--------------------------------------------------------------------------
  */

  const transaction =
    await sequelize.transaction();

  try {
    /*
    |--------------------------------------------------------------------------
    | DUPLICATE CHECK — EXISTING USERS
    |--------------------------------------------------------------------------
    */

    const existingUser =
      await User.findOne({
        where: {
          email: normalizedEmail,
        },
        transaction,
        attributes: ["id"],
      });

    if (existingUser) {
      throw new Error(
        "An account already exists with this email address."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | DUPLICATE CHECK — EXISTING APPLICATIONS
    |--------------------------------------------------------------------------
    */

    const existingEmailApplication =
      await FreshmanApplication.findOne({
        where: {
          email: normalizedEmail,

          status: {
            [Op.in]: [
              "PENDING",
              "APPROVED",
              "ASSIGNED",
              "REGISTERED",
            ],
          },
        },

        transaction,

        attributes: ["id", "applicationNumber"],
      });

    if (existingEmailApplication) {
      throw new Error(
        "A freshman application already exists with this email address."
      );
    }

    const existingNationalIdApplication =
      await FreshmanApplication.findOne({
        where: {
          nationalId:
            normalizedNationalId,

          status: {
            [Op.in]: [
              "PENDING",
              "APPROVED",
              "ASSIGNED",
              "REGISTERED",
            ],
          },
        },

        transaction,

        attributes: ["id", "applicationNumber"],
      });

    if (existingNationalIdApplication) {
      throw new Error(
        "A freshman application already exists with this National ID / FIN number."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | PASSWORD HASH
    |--------------------------------------------------------------------------
    */

    const passwordHash =
      await bcrypt.hash(
        normalizedPassword,
        12
      );

    /*
    |--------------------------------------------------------------------------
    | APPLICATION NUMBER
    |--------------------------------------------------------------------------
    */

    const applicationNumber =
      await createUniqueApplicationNumber(
        transaction
      );

    /*
    |--------------------------------------------------------------------------
    | CREATE APPLICATION
    |--------------------------------------------------------------------------
    */

    const application =
      await FreshmanApplication.create(
        {
          applicationNumber,

          firstName:
            normalizedFirstName,

          middleName:
            normalizedMiddleName,

          lastName:
            normalizedLastName,

          dateOfBirth:
            normalizedDateOfBirth,

          gender:
            normalizedGender,

          phone:
            normalizedPhone,

          email:
            normalizedEmail,

          nationalId:
            normalizedNationalId,

          academicYear:
            normalizedAcademicYear,

          stream:
            normalizedStream,

          previousSchool:
            normalizedPreviousSchool,

          region:
            normalizedRegion || null,

          city:
            normalizedCity || null,

          woreda:
            normalizedWoreda || null,

          address:
            normalizedAddress || null,

          emergencyName:
            normalizedEmergencyName || null,

          emergencyPhone:
            normalizedEmergencyPhone || null,

          passwordHash,

          termsAccepted: true,

          termsAcceptedAt:
            new Date(),

          status: "PENDING",

          submittedAt:
            new Date(),
        },

        {
          transaction,
        }
      );

    /*
    |--------------------------------------------------------------------------
    | SAVE SIX DOCUMENTS
    |--------------------------------------------------------------------------
    */

    for (
      const fieldName of REQUIRED_DOCUMENTS
    ) {
      const file =
        getUploadedFile(
          files,
          fieldName
        );

      const documentType =
        DOCUMENT_TYPES[
          fieldName
        ];

      const relativePath =
        path.join(
          "uploads",
          "freshman",
          file.filename
        );

      await FreshmanDocument.create(
        {
          applicationId:
            application.id,

          documentType,

          originalName:
            file.originalname,

          storedName:
            file.filename,

          filePath:
            relativePath,

          mimeType:
            file.mimetype,

          fileSize:
            file.size,

          uploadedAt:
            new Date(),
        },

        {
          transaction,
        }
      );
    }

    /*
    |--------------------------------------------------------------------------
    | NOTIFY ACTIVE ADMINISTRATORS / REGISTRARS
    |--------------------------------------------------------------------------
    */

    const reviewers =
      await User.findAll({
        where: {
          role: {
            [Op.in]: [
              "ADMIN",
              "REGISTRAR",
            ],
          },

          isActive: true,
        },

        attributes: ["id"],

        transaction,
      });

    for (const reviewer of reviewers) {
      await Notification.create(
        {
          userId: reviewer.id,

          type: "APPROVAL",

          title:
            "New Freshman Registration",

          message:
            `A new freshman admission application (${applicationNumber}) has been submitted by ${normalizedFirstName} ${normalizedLastName}.`,

          link:
            "/freshman-applications",

          metadata: {
            applicationId:
              application.id,

            applicationNumber,

            status:
              "PENDING",
          },

          isRead: false,
          readAt: null,
        },

        {
          transaction,
        }
      );
    }

    /*
    |--------------------------------------------------------------------------
    | COMMIT
    |--------------------------------------------------------------------------
    */

    await transaction.commit();

    return {
      id: application.id,

      applicationNumber,

      status: application.status,

      submittedAt:
        application.submittedAt,

      applicant: {
        firstName:
          application.firstName,

        middleName:
          application.middleName,

        lastName:
          application.lastName,

        email:
          application.email,
      },

      documentsUploaded:
        REQUIRED_DOCUMENTS.length,
    };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

module.exports = {
  createFreshmanApplication,
};
