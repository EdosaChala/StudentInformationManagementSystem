const sequelize = require("./database");
const Enrollment = require("../models/Enrollment");

async function testEnrollmentModel() {
  try {
    await sequelize.authenticate();

    await Enrollment.sync();

    console.log("Enrollment model connected successfully.");
    console.log("Enrollments table created successfully.");

    await sequelize.close();
  } catch (error) {
    console.error("Enrollment model test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testEnrollmentModel();