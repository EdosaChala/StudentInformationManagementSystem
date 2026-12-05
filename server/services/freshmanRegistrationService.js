const fs = require("fs");
const { Op } = require("sequelize");

const sequelize = require("../config/database");

const User = require("../models/User");
const Student = require("../models/Student");
const FreshmanApplication = require("../models/FreshmanApplication");
const FreshmanDocument = require("../models/FreshmanDocument");
const FreshmanEligibility = require("../models/FreshmanEligibility");
const AcademicTerm = require("../models/AcademicTerm");
const {
  normalizeEthiopianMobile,
  normalizeFAN,
} = require("../utils/ethiopianValidation");

const { hashPassword } = require("./authService");
const {
  assignUserToGeneralDepartment,
} = require("./generalDepartmentService");

const FRESHMAN_LATE_PENALTY_PER_DAY = 100;

function startOfDay(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

async function getFreshmanRegistrationTerm(transaction) {
  const currentTerm = await AcademicTerm.findOne({
    where: { isCurrent: true },
    order: [["academicYear", "DESC"], ["id", "DESC"]],
    transaction,
  });

  if (!currentTerm || currentTerm.semester !== "II") return currentTerm;

  const firstSemesterTerm = await AcademicTerm.findOne({
    where: {
      academicYear: currentTerm.academicYear,
      semester: "I",
    },
    order: [["id", "DESC"]],
    transaction,
  });

  return firstSemesterTerm || currentTerm;
}

/*
|--------------------------------------------------------------------------
| Document Types
|--------------------------------------------------------------------------
*/

const DOCUMENT_TYPES = {
  grade8: "Grade 8 Certificate",
  grade9: "Grade 9 Certificate",
  grade10: "Grade 10 Certificate",
  grade11: "Grade 11 Certificate",
  grade12: "Grade 12 Certificate",
  nationalExam: "National Examination Result",
};

const REQUIRED_DOCUMENT_FIELDS = Object.keys(DOCUMENT_TYPES);
const COMBINED_DOCUMENT_FIELD = "combinedDocument";

/*
|--------------------------------------------------------------------------
| Application Status
|--------------------------------------------------------------------------
*/

const APPLICATION_STATUS = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

/*
|--------------------------------------------------------------------------
| Eligibility Status
|--------------------------------------------------------------------------
*/

const ELIGIBILITY_STATUS = {
  ELIGIBLE: "ELIGIBLE",
  REGISTERED: "REGISTERED",
  BLOCKED: "BLOCKED",
};

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

function clean(value) {
  if (value === undefined || value === null) {
    return "";
  }

  return String(value).trim();
}

function normalizeEmail(email) {
  return clean(email).toLowerCase();
}

const { isValidGmailEmail } = require("../utils/emailValidation");

/*
|--------------------------------------------------------------------------
| National ID Normalization
|--------------------------------------------------------------------------
|
| National ID is now the ONLY official student identity key used by
| the freshman eligibility system.
|
*/

function normalizeNationalId(nationalId) {
  return normalizeFAN(nationalId) || "";
}

function normalizeStatus(status) {
  const value = clean(status).toLowerCase();

  if (value === "pending") {
    return APPLICATION_STATUS.PENDING;
  }

  if (value === "approved") {
    return APPLICATION_STATUS.APPROVED;
  }

  if (value === "rejected") {
    return APPLICATION_STATUS.REJECTED;
  }

  return null;
}

function normalizeEligibilityStatus(status) {
  const value = clean(status).toUpperCase();

  if (
    Object.values(ELIGIBILITY_STATUS).includes(value)
  ) {
    return value;
  }

  return null;
}

/*
|--------------------------------------------------------------------------
| Remove uploaded files when a database transaction fails
|--------------------------------------------------------------------------
*/

async function cleanupUploadedFiles(files) {
  if (!files || typeof files !== "object") {
    return;
  }

  const filePaths = [];

  for (const fieldName of [COMBINED_DOCUMENT_FIELD, ...REQUIRED_DOCUMENT_FIELDS]) {
    if (!Array.isArray(files[fieldName])) {
      continue;
    }

    for (const file of files[fieldName]) {
      if (file && file.path) {
        filePaths.push(file.path);
      }
    }
  }

  await Promise.all(
    filePaths.map(async (filePath) => {
      try {
        await fs.promises.unlink(filePath);
      } catch (error) {
        /*
         * Ignore missing files.
         * The database transaction is still allowed to fail normally.
         */
        if (error.code !== "ENOENT") {
          console.error(
            "Failed to remove uploaded file:",
            filePath,
            error.message
          );
        }
      }
    })
  );
}

/*
|--------------------------------------------------------------------------
| Registration Validation
|--------------------------------------------------------------------------
|
| Official academic/personal information is NOT required from the
| applicant anymore because it comes from FreshmanEligibility.
|
| The only official identity value the applicant must provide is
| National ID.
|
*/

function validateRegistration(data, files) {
  const requiredApplicantFields = [
    "nationalId",
    "phone",
    "email",
    "address",
    "emergencyName",
    "emergencyPhone",
    "password",
  ];

  for (const field of requiredApplicantFields) {
    if (!clean(data[field])) {
      throw new Error(`${field} is required.`);
    }
  }

  if (!normalizeFAN(data.nationalId)) {
    throw new Error("FAN must contain exactly 12 digits.");
  }
  if (!normalizeEthiopianMobile(data.phone)) {
    throw new Error("Enter a valid Ethiopian mobile number: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.");
  }
  if (!normalizeEthiopianMobile(data.emergencyPhone)) {
    throw new Error("Enter a valid Ethiopian mobile number for the emergency contact: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.");
  }

  /*
  |--------------------------------------------------------------------------
  | Password
  |--------------------------------------------------------------------------
  */

  if (clean(data.password).length < 8) {
    throw new Error(
      "Password must be at least 8 characters."
    );
  }

  if (
    clean(data.password) !==
    clean(data.confirmPassword)
  ) {
    throw new Error(
      "Password and confirmation password do not match."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Terms
  |--------------------------------------------------------------------------
  */

  const acceptedTerms =
    data.terms === true ||
    data.terms === "true" ||
    data.terms === "1" ||
    data.terms === 1;

  if (!acceptedTerms) {
    throw new Error(
      "You must accept the terms and conditions."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Email
  |--------------------------------------------------------------------------
  */

  const email = normalizeEmail(data.email);

  if (!isValidGmailEmail(email)) {
    throw new Error(
      "Please provide a valid Gmail address ending in @gmail.com."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Documents
  |--------------------------------------------------------------------------
  */

  const combinedDocument = files?.[COMBINED_DOCUMENT_FIELD]?.[0];
  if (!combinedDocument) {
    for (const field of REQUIRED_DOCUMENT_FIELDS) {
      if (
        !files ||
      !files[field] ||
      !Array.isArray(files[field]) ||
      files[field].length === 0
    ) {
      throw new Error(
        `The ${field} document is required.`
      );
    }
    }
  }
}

/*
|--------------------------------------------------------------------------
| Load Official Eligibility Record
|--------------------------------------------------------------------------
*/

async function getEligibilityForRegistration(
  nationalId,
  transaction
) {
  const normalizedNationalId =
    normalizeNationalId(nationalId);

  if (!normalizedNationalId) {
    throw new Error("FAN must contain exactly 12 digits.");
  }

  /*
  |--------------------------------------------------------------------------
  | Lock the eligibility row.
  |--------------------------------------------------------------------------
  |
  | This prevents two registration requests for the same National ID
  | from registering the student at the same time.
  |
  */

  const eligibility =
    await FreshmanEligibility.findOne({
      where: {
        nationalId: normalizedNationalId,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

  if (!eligibility) {
    throw new Error(
      "This National ID is not found in the official freshman eligibility list."
    );
  }

  const eligibilityStatus =
    normalizeEligibilityStatus(
      eligibility.registrationStatus
    );

  if (!eligibilityStatus) {
    throw new Error(
      "The eligibility record has an invalid registration status."
    );
  }

  if (
    eligibilityStatus ===
    ELIGIBILITY_STATUS.BLOCKED
  ) {
    throw new Error(
      "This student is currently blocked from freshman registration. Please contact the Registrar."
    );
  }

  if (
    eligibilityStatus ===
    ELIGIBILITY_STATUS.REGISTERED
  ) {
    throw new Error(
      "This National ID has already been used for freshman registration."
    );
  }

  if (
    eligibilityStatus !==
    ELIGIBILITY_STATUS.ELIGIBLE
  ) {
    throw new Error(
      "This National ID is not currently eligible for freshman registration."
    );
  }

  return eligibility;
}

/*
|--------------------------------------------------------------------------
| Register Freshman
|--------------------------------------------------------------------------
|
| Creates:
|
| 1. An inactive STUDENT User
| 2. A Pending FreshmanApplication
| 3. All required documents
| 4. Marks the official eligibility record as REGISTERED
|
| IMPORTANT:
|
| Official information comes ONLY from FreshmanEligibility.
|
|--------------------------------------------------------------------------
*/

async function registerFreshman(data, files) {
  validateRegistration(data, files);

  const email = normalizeEmail(data.email);

  const nationalId =
    normalizeNationalId(data.nationalId);
  const phone = normalizeEthiopianMobile(data.phone);
  const emergencyPhone = normalizeEthiopianMobile(data.emergencyPhone);

  /*
  |--------------------------------------------------------------------------
  | Check whether email already belongs to a user
  |--------------------------------------------------------------------------
  */

  const existingUser = await User.findOne({
    where: {
      email,
    },
  });

  if (existingUser) {
    const existingApplication =
      await FreshmanApplication.findOne({
        where: {
          userId: existingUser.id,
        },
      });

    if (existingApplication) {
      const existingStatus =
        normalizeStatus(
          existingApplication.status
        );

      if (
        existingStatus ===
        APPLICATION_STATUS.PENDING
      ) {
        throw new Error(
          "A freshman application with this email is already pending review."
        );
      }

      if (
        existingStatus ===
        APPLICATION_STATUS.APPROVED
      ) {
        throw new Error(
          "This email already belongs to an approved student account."
        );
      }

      if (
        existingStatus ===
        APPLICATION_STATUS.REJECTED
      ) {
        throw new Error(
          "A previous freshman application using this email was rejected. Please contact the Registrar."
        );
      }
    }

    throw new Error(
      "An account with this email already exists. Please use another email address."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Start transaction
  |--------------------------------------------------------------------------
  */

  const transaction =
    await sequelize.transaction();

  try {
    /*
    |--------------------------------------------------------------------------
    | STEP 1
    | Verify National ID against official eligibility list
    |--------------------------------------------------------------------------
    */

    const eligibility =
      await getEligibilityForRegistration(
        nationalId,
        transaction
      );

    /*
    |--------------------------------------------------------------------------
    | STEP 2
    | Extract OFFICIAL information
    |--------------------------------------------------------------------------
    |
    | These values come from the database.
    |
    | We do NOT trust values such as:
    |
    | data.firstName
    | data.lastName
    | data.dateOfBirth
    | data.gender
    | data.academicYear
    | data.stream
    | data.previousSchool
    | data.region
    | data.city
    | data.woreda
    |
    */

    const officialStudent = {
      nationalId: eligibility.nationalId,
      firstName: eligibility.firstName,
      middleName: eligibility.middleName,
      lastName: eligibility.lastName,
      dateOfBirth: eligibility.dateOfBirth,
      gender: eligibility.gender,
      academicYear: eligibility.academicYear,
      stream: eligibility.stream,
      previousSchool: eligibility.previousSchool,
      region: eligibility.region,
      city: eligibility.city,
      woreda: eligibility.woreda,
    };

    const currentTerm = await getFreshmanRegistrationTerm(transaction);

    const today = startOfDay(new Date());
    const registrationEnd = currentTerm?.registrationEnd
      ? startOfDay(currentTerm.registrationEnd)
      : today;
    const penaltyStart = currentTerm?.penaltyRegistrationStart ? startOfDay(currentTerm.penaltyRegistrationStart) : null;
    const penaltyEnd = currentTerm?.penaltyRegistrationEnd ? startOfDay(currentTerm.penaltyRegistrationEnd) : null;
    if (penaltyStart && today > registrationEnd && today < penaltyStart) {
      throw new Error(`Registration is closed until the penalty-registration period starts on ${currentTerm.penaltyRegistrationStart}.`);
    }
    if (penaltyEnd && today > penaltyEnd) {
      throw new Error(`Registration closed. The penalty-registration period ended on ${currentTerm.penaltyRegistrationEnd}.`);
    }
    const isLateRegistration = today > registrationEnd;
    const daysLate = isLateRegistration
      ? Math.ceil((today - registrationEnd) / (1000 * 60 * 60 * 24))
      : 0;
    const penaltyAmount = daysLate * FRESHMAN_LATE_PENALTY_PER_DAY;

    /*
    |--------------------------------------------------------------------------
    | STEP 3
    | Check for existing application using official National ID
    |--------------------------------------------------------------------------
    */

    const existingApplication =
      await FreshmanApplication.findOne({
        where: {
          nationalId: officialStudent.nationalId,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

    if (existingApplication) {
      const existingStatus =
        normalizeStatus(
          existingApplication.status
        );

      if (
        existingStatus ===
        APPLICATION_STATUS.PENDING
      ) {
        throw new Error(
          "A freshman application with this National ID is already pending review."
        );
      }

      if (
        existingStatus ===
        APPLICATION_STATUS.APPROVED
      ) {
        throw new Error(
          "A freshman application with this National ID has already been approved."
        );
      }

      if (
        existingStatus ===
        APPLICATION_STATUS.REJECTED
      ) {
        throw new Error(
          "A previous freshman application with this National ID was rejected. Please contact the Registrar."
        );
      }

      throw new Error(
        "A freshman application with this National ID already exists."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | STEP 4
    | Check duplicate email again inside transaction
    |--------------------------------------------------------------------------
    |
    | This gives an additional protection against simultaneous
    | registration requests.
    |
    */

    const transactionalExistingUser =
      await User.findOne({
        where: {
          email,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

    if (transactionalExistingUser) {
      throw new Error(
        "An account with this email already exists. Please use another email address."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | STEP 5
    | Hash Password
    |--------------------------------------------------------------------------
    */

    const hashedPassword =
      await hashPassword(
        clean(data.password)
      );

    /*
    |--------------------------------------------------------------------------
    | STEP 6
    | Create inactive STUDENT User
    |--------------------------------------------------------------------------
    |
    | The student's official first and last names come from
    | FreshmanEligibility, not from the browser.
    |
    */

    const user = await User.create(
      {
        firstName:
          officialStudent.firstName,

        lastName:
          officialStudent.lastName,

        email,

        password:
          hashedPassword,

        role: "STUDENT",

        isActive: false,
      },
      {
        transaction,
      }
    );

    /*
    |--------------------------------------------------------------------------
    | STEP 7
    | Create Freshman Application
    |--------------------------------------------------------------------------
    |
    | OFFICIAL FIELDS = FreshmanEligibility
    |
    | APPLICANT FIELDS = registration form
    |
    */

    const application =
      await FreshmanApplication.create(
        {
          userId: user.id,

          /*
          | Official identity
          */
          firstName:
            officialStudent.firstName,

          middleName:
            officialStudent.middleName,

          lastName:
            officialStudent.lastName,

          dateOfBirth:
            officialStudent.dateOfBirth,

          gender:
            clean(
              officialStudent.gender
            ).toUpperCase(),

          nationalId:
            officialStudent.nationalId,

          /*
          | Applicant contact information
          */
          phone,

          email,

          /*
          | Official academic information
          */
          academicYear:
            officialStudent.academicYear,

          stream:
            clean(
              officialStudent.stream
            ).toUpperCase(),

          previousSchool:
            officialStudent.previousSchool,

          /*
          | Official address/location information
          */
          region:
            officialStudent.region,

          city:
            officialStudent.city,

          woreda:
            officialStudent.woreda,

          /*
          | Applicant-provided current address/contact
          */
          address:
            clean(data.address),

          emergencyName:
            clean(data.emergencyName),

          emergencyPhone,

          /*
          | Initial status
          */
          status:
            APPLICATION_STATUS.PENDING,

          termsAccepted:
            true,

          isLateRegistration,
          daysLate,
          penaltyAmount,
          penaltyStatus: "UNPAID",
        },
        {
          transaction,
        }
      );

    /*
    |--------------------------------------------------------------------------
    | Create the linked Student profile immediately
    |--------------------------------------------------------------------------
    |
    | The account remains inactive until Admin/Registrar approval, but the
    | Student record must already exist so the freshman is linked to Year 1
    | as soon as the registration is submitted.
    |
    */
    const existingStudent =
      await Student.findOne({
        where: {
          studentId: clean(eligibility.studentId),
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

    if (
      existingStudent &&
      existingStudent.userId &&
      Number(existingStudent.userId) !== Number(user.id)
    ) {
      throw new Error(
        "The reserved Student ID is already linked to another student account."
      );
    }

    const studentProfile =
      existingStudent ||
      await Student.create(
        {
          userId: user.id,
          studentId: clean(eligibility.studentId),
          firstName: officialStudent.firstName,
          middleName: officialStudent.middleName || null,
          lastName: officialStudent.lastName,
          email,
          dateOfBirth: officialStudent.dateOfBirth || null,
          gender: clean(officialStudent.gender).toUpperCase() || null,
          phone: phone || null,
          address: clean(data.address) || null,
          enrollmentDate: new Date(),
          yearLevel: 1,
          status: "INACTIVE",
          programId: null,
          curriculumId: null,
        },
        { transaction }
      );

    if (existingStudent) {
      existingStudent.userId = user.id;
      existingStudent.yearLevel = 1;
      existingStudent.status = "INACTIVE";
      await existingStudent.save({ transaction });
    }

    /*
    |--------------------------------------------------------------------------
    | STEP 8
    | Create Documents
    |--------------------------------------------------------------------------
    */

    const documents = [];

    const combinedFile = files?.[COMBINED_DOCUMENT_FIELD]?.[0];
    const documentEntries = combinedFile
      ? [["Combined Academic Records", combinedFile]]
      : REQUIRED_DOCUMENT_FIELDS.map((fieldName) => [fieldName, files?.[fieldName]?.[0]]);
    for (const [documentType, file] of documentEntries) {
      if (!file) throw new Error("A required academic document is missing.");
      const document =
        await FreshmanDocument.create(
          {
            applicationId:
              application.id,

            documentType:
              combinedFile ? documentType : DOCUMENT_TYPES[documentType],

            originalName:
              file.originalname || null,

            fileName:
              file.filename || null,

            filePath:
              file.path || null,

            mimeType:
              file.mimetype || null,

            fileSize:
              file.size || 0,

            verified: false,

            verifiedAt: null,

            verifiedBy: null,

            verificationNote: null,
          },
          {
            transaction,
          }
        );

      documents.push(document);
    }

    /*
    |--------------------------------------------------------------------------
    | STEP 9
    | Mark eligibility as REGISTERED
    |--------------------------------------------------------------------------
    |
    | This makes sure the same National ID cannot create another
    | freshman registration.
    |
    */

    eligibility.registrationStatus =
      ELIGIBILITY_STATUS.REGISTERED;

    eligibility.registeredAt =
      new Date();

    eligibility.lastUpdatedBy =
      data.registeredBy || null;

    await eligibility.save({
      transaction,
    });

    /*
    |--------------------------------------------------------------------------
    | STEP 10
    | Commit transaction
    |--------------------------------------------------------------------------
    */

    await transaction.commit();

    /*
    |--------------------------------------------------------------------------
    | Return
    |--------------------------------------------------------------------------
    */

    return {
      application:
        application.toJSON(),

      documents:
        documents.map((document) =>
          document.toJSON()
        ),

      officialStudent,

      student: {
        id: studentProfile.id,
        studentId: studentProfile.studentId,
        yearLevel: studentProfile.yearLevel,
        status: studentProfile.status,
      },

      eligibility: {
        id: eligibility.id,
        nationalId:
          eligibility.nationalId,
        registrationStatus:
          eligibility.registrationStatus,
        registeredAt:
          eligibility.registeredAt,
      },
    };
  } catch (error) {
    /*
    |--------------------------------------------------------------------------
    | Rollback
    |--------------------------------------------------------------------------
    */

    await transaction.rollback();

    /*
    |--------------------------------------------------------------------------
    | Remove uploaded files because the database operation failed
    |--------------------------------------------------------------------------
    */

    await cleanupUploadedFiles(files);

    throw error;
  }
}

/*
|--------------------------------------------------------------------------
| Get Freshman Application By ID
|--------------------------------------------------------------------------
*/

async function getFreshmanById(id) {
  const application =
    await FreshmanApplication.findByPk(
      id,
      {
        include: [
          {
            model:
              FreshmanDocument,

            as: "documents",
          },
        ],
      }
    );

  return application;
}

/*
|--------------------------------------------------------------------------
| Get All Freshman Applications
|--------------------------------------------------------------------------
*/

async function getAllFreshmanApplications() {
  const applications =
    await FreshmanApplication.findAll(
      {
        include: [
          {
            model:
              FreshmanDocument,

            as: "documents",
          },
        ],

        order: [
          ["createdAt", "DESC"],
        ],
      }
    );

  return applications;
}

/*
|--------------------------------------------------------------------------
| Update Freshman Application Status
|--------------------------------------------------------------------------
|
| Registrar/Admin uses this function.
|
| Pending
| Approved
| Rejected
|
|--------------------------------------------------------------------------
*/

async function updateFreshmanStatus(
  id,
  data
) {
  const transaction =
    await sequelize.transaction();

  try {
    /*
    |--------------------------------------------------------------------------
    | Find application
    |--------------------------------------------------------------------------
    */

    const application =
      await FreshmanApplication.findByPk(
        id,
        {
          transaction,
          lock: transaction.LOCK.UPDATE,
        }
      );

    if (!application) {
      throw new Error(
        "Freshman application not found."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Normalize status
    |--------------------------------------------------------------------------
    */

    const status =
      normalizeStatus(data.status);

    if (!status) {
      throw new Error(
        "Invalid application status. Use Pending, Approved, or Rejected."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Don't change approved application
    |--------------------------------------------------------------------------
    */

    const currentStatus =
      normalizeStatus(
        application.status
      );

    if (
      currentStatus ===
        APPLICATION_STATUS.APPROVED &&
      status !==
        APPLICATION_STATUS.APPROVED
    ) {
      throw new Error(
        "An approved application cannot be changed to another status."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Rejection reason
    |--------------------------------------------------------------------------
    */

    if (
      status ===
        APPLICATION_STATUS.REJECTED &&
      !clean(data.rejectionReason)
    ) {
      throw new Error(
        "A rejection reason is required when rejecting an application."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Update application status
    |--------------------------------------------------------------------------
    */

    application.status =
      status;

    if (
      status ===
      APPLICATION_STATUS.REJECTED
    ) {
      application.rejectionReason =
        clean(
          data.rejectionReason
        );
    } else {
      application.rejectionReason =
        null;
    }

    /*
    |--------------------------------------------------------------------------
    | Reviewer
    |--------------------------------------------------------------------------
    |
    | Controller supplies req.user.id.
    |
    */

    application.reviewedBy =
      data.reviewedBy || null;

    application.reviewedAt =
      new Date();

    await application.save({
      transaction,
    });

    /*
    |--------------------------------------------------------------------------
    | Find User
    |--------------------------------------------------------------------------
    */

    let user = null;

    if (application.userId) {
      user =
        await User.findByPk(
          application.userId,
          {
            transaction,
            lock: transaction.LOCK.UPDATE,
          }
        );
    }

    /*
    |--------------------------------------------------------------------------
    | APPROVED
    |--------------------------------------------------------------------------
    |
    | Approval performs THREE important operations:
    |
    | 1. Activate the user account.
    | 2. Find the reserved Student ID from FreshmanEligibility.
    | 3. Create/update the real Student record.
    |
    */

    if (
      status ===
      APPLICATION_STATUS.APPROVED
    ) {
      if (!user) {
        throw new Error(
          "The freshman application is not linked to a user account."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Find official eligibility record
      |--------------------------------------------------------------------------
      */

      const normalizedNationalId =
        normalizeNationalId(
          application.nationalId
        );

      if (!normalizedNationalId) {
        throw new Error(
          "Freshman application does not contain a valid National ID."
        );
      }

      const eligibility =
        await FreshmanEligibility.findOne(
          {
            where: {
              nationalId:
                normalizedNationalId,
            },
            transaction,
            lock: transaction.LOCK.UPDATE,
          }
        );

      if (!eligibility) {
        throw new Error(
          "Official freshman eligibility record was not found for this applicant."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Student ID must already be reserved
      |--------------------------------------------------------------------------
      */

      const reservedStudentId =
        clean(
          eligibility.studentId
        );

      if (!reservedStudentId) {
        throw new Error(
          "No Student ID has been reserved for this freshman. Import/resequence the official eligibility CSV first."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Verify official identity
      |--------------------------------------------------------------------------
      |
      | Never take the student's official name from the browser during
      | approval. FreshmanEligibility remains the authoritative source.
      |
      */

      const firstName =
        clean(
          eligibility.firstName
        );

      const lastName =
        clean(
          eligibility.lastName
        );

      if (!firstName || !lastName) {
        throw new Error(
          "Official freshman identity information is incomplete."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Find existing Student record
      |--------------------------------------------------------------------------
      |
      | First search by userId.
      | Then search by reserved Student ID.
      |
      | This prevents duplicate Student records when approval is repeated
      | or when a Student record already exists.
      |
      */

      let studentByUser = null;
      let studentById = null;

      if (user.id) {
        studentByUser =
          await Student.findOne(
            {
              where: {
                userId: user.id,
              },
              transaction,
              lock: transaction.LOCK.UPDATE,
            }
          );
      }

      studentById =
        await Student.findOne(
          {
            where: {
              studentId:
                reservedStudentId,
            },
            transaction,
            lock: transaction.LOCK.UPDATE,
          }
        );

      /*
      |--------------------------------------------------------------------------
      | Detect conflicting Student records
      |--------------------------------------------------------------------------
      */

      if (
        studentByUser &&
        studentById &&
        studentByUser.id !==
          studentById.id
      ) {
        throw new Error(
          "Student account conflict detected: the user and reserved Student ID belong to different Student records."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Select existing Student or prepare a new one
      |--------------------------------------------------------------------------
      */

      let student =
        studentByUser ||
        studentById;

      /*
      |--------------------------------------------------------------------------
      | Create or update Student
      |--------------------------------------------------------------------------
      */

      if (!student) {
        student =
          await Student.create(
            {
              userId:
                user.id,

              studentId:
                reservedStudentId,

              firstName:
                firstName,

              lastName:
                lastName,

              email:
                user.email ||
                application.email ||
                null,

              dateOfBirth:
                eligibility.dateOfBirth ||
                null,

              gender:
                eligibility.gender ||
                null,

              phone:
                normalizeEthiopianMobile(application.phone || user.phone) || null,

              address:
                application.address ||
                null,

              enrollmentDate:
                new Date(),

              yearLevel:
                1,

              status:
                "ACTIVE",

              /*
              |----------------------------------------------------------------
              | Program and curriculum are assigned later by academic
              | placement. They intentionally remain NULL at this stage.
              |----------------------------------------------------------------
              */

              programId:
                null,

              curriculumId:
                null,

              degreeLevel:
                "BACHELOR",
            },
            {
              transaction,
            }
          );
      } else {
        /*
        |--------------------------------------------------------------------------
        | Existing Student
        |--------------------------------------------------------------------------
        |
        | Keep academic placement information already assigned.
        | Update only the freshman identity/account information.
        |
        */

        student.userId =
          user.id;

        student.studentId =
          reservedStudentId;

        student.firstName =
          firstName;

        student.lastName =
          lastName;

        student.email =
          user.email ||
          application.email ||
          student.email;

        student.dateOfBirth =
          eligibility.dateOfBirth ||
          student.dateOfBirth;

        student.gender =
          eligibility.gender ||
          student.gender;

        student.phone =
          normalizeEthiopianMobile(application.phone || user.phone || student.phone) || null;

        student.address =
          application.address ||
          student.address;

        student.status =
          "ACTIVE";

        // Every student entering through freshman registration starts in Year 1.
        // This must also apply when an existing Student record is reused.
        student.yearLevel = 1;

        // Approved freshman students enter the undergraduate/bachelor level.
        // A later program placement remains authoritative for the displayed
        // degree level and can override this admission default.
        if (!student.programId && !student.degreeLevel) {
          student.degreeLevel = "BACHELOR";
        }

        /*
        |----------------------------------------------------------------------
        | Do NOT overwrite programId/curriculumId if they already exist.
        |---------------------------------------------------------------------- 
        */

        await student.save({
          transaction,
        });
      }

      /*
      |--------------------------------------------------------------------------
      | Activate User
      |--------------------------------------------------------------------------
      */

      user.isActive =
        true;

      user.role =
        "STUDENT";

      // Freshmen remain in the temporary General Department until
      // their first-year academic placement is completed.
      if (!student.programId) {
        await assignUserToGeneralDepartment(
          user,
          transaction
        );
      }

      await user.save({
        transaction,
      });

      /*
      |--------------------------------------------------------------------------
      | Keep eligibility registered
      |--------------------------------------------------------------------------
      */

      eligibility.registrationStatus =
        "REGISTERED";

      if (!eligibility.registeredAt) {
        eligibility.registeredAt =
          new Date();
      }

      eligibility.lastUpdatedBy =
        data.reviewedBy || null;

      await eligibility.save({
        transaction,
      });

      /*
      |--------------------------------------------------------------------------
      | Attach Student ID to application response
      |--------------------------------------------------------------------------
      |
      | This does not require changing the FreshmanApplication database
      | structure. It makes the approved Student ID available in the API
      | response.
      |
      */

      application.setDataValue(
        "studentId",
        student.studentId
      );

      application.setDataValue(
        "studentRecordId",
        student.id
      );
    }

    /*
    |--------------------------------------------------------------------------
    | REJECTED
    |--------------------------------------------------------------------------
    */

    if (
      status ===
      APPLICATION_STATUS.REJECTED
    ) {
      if (user) {
        user.isActive =
          false;

        await user.save({
          transaction,
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | PENDING
    |--------------------------------------------------------------------------
    */

    if (
      status ===
      APPLICATION_STATUS.PENDING
    ) {
      if (user) {
        user.isActive =
          false;

        await user.save({
          transaction,
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Commit
    |--------------------------------------------------------------------------
    */

    await transaction.commit();

    /*
    |--------------------------------------------------------------------------
    | Reload application with documents
    |--------------------------------------------------------------------------
    */

    const updatedApplication =
      await FreshmanApplication.findByPk(
        application.id,
        {
          include: [
            {
              model:
                FreshmanDocument,

              as: "documents",
            },
          ],
        }
      );

    /*
    |--------------------------------------------------------------------------
    | Re-attach Student ID to response
    |--------------------------------------------------------------------------
    */

    if (
      status ===
      APPLICATION_STATUS.APPROVED
    ) {
      const approvedStudent =
        await Student.findOne({
          where: {
            userId:
              application.userId,
          },
        });

      if (approvedStudent) {
        updatedApplication.setDataValue(
          "studentId",
          approvedStudent.studentId
        );

        updatedApplication.setDataValue(
          "studentRecordId",
          approvedStudent.id
        );
      }
    }

    return updatedApplication;
  } catch (error) {
    await transaction.rollback();

    throw error;
  }
}

/*
|--------------------------------------------------------------------------
| Verify Freshman Document
|--------------------------------------------------------------------------
*/

async function verifyDocument(
  documentId,
  data
) {
  const document =
    await FreshmanDocument.findByPk(
      documentId
    );

  if (!document) {
    throw new Error(
      "Freshman document not found."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Verified value
  |--------------------------------------------------------------------------
  */

  const verified =
    data.verified === true ||
    data.verified === "true" ||
    data.verified === "1" ||
    data.verified === 1;

  document.verified =
    verified;

  /*
  |--------------------------------------------------------------------------
  | Verified By
  |--------------------------------------------------------------------------
  */

  document.verifiedBy =
    data.verifiedBy || null;

  /*
  |--------------------------------------------------------------------------
  | Verification Note
  |--------------------------------------------------------------------------
  */

  document.verificationNote =
    clean(
      data.verificationNote
    ) || null;

  /*
  |--------------------------------------------------------------------------
  | Verification Date
  |--------------------------------------------------------------------------
  */

  document.verifiedAt =
    verified
      ? new Date()
      : null;

  /*
  |--------------------------------------------------------------------------
  | Save
  |--------------------------------------------------------------------------
  */

  await document.save();

  return document;
}

/*
|--------------------------------------------------------------------------
| Get Freshman Document By ID
|--------------------------------------------------------------------------
*/

async function getFreshmanDocumentById(
  documentId
) {
  const id =
    Number(documentId);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    throw new Error(
      "Invalid document ID."
    );
  }

  const document =
    await FreshmanDocument.findByPk(id);

  if (!document) {
    throw new Error(
      "Freshman document not found."
    );
  }

  return document;
}

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  registerFreshman,
  getFreshmanById,
  getAllFreshmanApplications,
  updateFreshmanStatus,
  verifyDocument,
  getFreshmanDocumentById,
};
