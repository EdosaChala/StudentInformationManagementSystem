const sequelize = require("./database");
const Student = require("../models/Student");

async function testStudentModel() {
  try {
    await sequelize.authenticate();

    await Student.sync();

    console.log("Student model connected successfully.");
    console.log("Students table created successfully.");

    await sequelize.close();
  } catch (error) {
    console.error("Student model test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testStudentModel();