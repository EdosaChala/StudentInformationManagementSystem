const sequelize = require("../config/database");
const {
  Student,
  FreshmanApplication,
  FreshmanEligibility,
} = require("../models");
const User = require("../models/User");
const {
  updateFreshmanStatus,
} = require("../services/freshmanRegistrationService");

async function main() {
  const applicationId = 5;

  const application =
    await FreshmanApplication.findByPk(applicationId);

  if (!application) {
    throw new Error(
      `Freshman application ${applicationId} was not found.`
    );
  }

  if (
    String(application.status).trim().toLowerCase() !==
    "approved"
  ) {
    throw new Error(
      `Application ${applicationId} is not approved. Current status: ${application.status}`
    );
  }

  if (!application.userId || !application.nationalId) {
    throw new Error(
      "The approved application is missing its linked user or National ID."
    );
  }

  const eligibility =
    await FreshmanEligibility.findOne({
      where: {
        nationalId: String(application.nationalId)
          .trim()
          .toUpperCase(),
      },
    });

  if (!eligibility || !eligibility.studentId) {
    throw new Error(
      "The official eligibility record or its reserved Student ID is missing."
    );
  }

  const reservedStudentId = eligibility.studentId;

  const existingByUser =
    await Student.findOne({
      where: {
        userId: application.userId,
      },
    });

  const existingById =
    await Student.findOne({
      where: {
        studentId: reservedStudentId,
      },
    });

  if (
    existingByUser &&
    existingById &&
    String(existingByUser.id) !== String(existingById.id)
  ) {
    throw new Error(
      "Conflict: the user and reserved Student ID belong to different Student records."
    );
  }

  if (
    existingById &&
    existingById.userId &&
    String(existingById.userId) !== String(application.userId)
  ) {
    throw new Error(
      "Conflict: the reserved Student ID is linked to a different user."
    );
  }

  const user =
    await User.findByPk(application.userId);

  if (!user) {
    throw new Error(
      "The user linked to this application was not found."
    );
  }

  console.log("Synchronizing approved freshman...");
  console.log("Application ID:", application.id);
  console.log("National ID:", application.nationalId);
  console.log("Reserved Student ID:", reservedStudentId);

  await updateFreshmanStatus(
    application.id,
    {
      status: application.status,
      reviewedBy: application.reviewedBy || null,
    }
  );

  const student =
    await Student.findOne({
      where: {
        userId: application.userId,
      },
    });

  if (!student) {
    throw new Error(
      "The approval service completed, but the Student record was not found."
    );
  }

  if (student.studentId !== reservedStudentId) {
    throw new Error(
      `Student ID mismatch. Expected ${reservedStudentId}, received ${student.studentId}.`
    );
  }

  const updatedUser =
    await User.findByPk(application.userId, {
      attributes: ["id", "email", "role", "isActive"],
    });

  console.log("\nSTUDENT RECORD VERIFIED:");
  console.log({
    studentRecordId: student.id,
    userId: student.userId,
    studentId: student.studentId,
    firstName: student.firstName,
    lastName: student.lastName,
    status: student.status,
  });

  console.log("\nUSER ACCOUNT:");
  console.log(updatedUser ? updatedUser.toJSON() : "NOT FOUND");

  console.log(
    "\nSUCCESS: The existing approved application is synchronized with its reserved Student ID."
  );
}

main()
  .catch((error) => {
    console.error("\nSYNCHRONIZATION FAILED:");
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close();
  });
