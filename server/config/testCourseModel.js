const sequelize = require("./database");
const Course = require("../models/Course");

async function testCourseModel() {
  try {
    await sequelize.authenticate();

    await Course.sync();

    console.log("Course model connected successfully.");
    console.log("Courses table created successfully.");

    await sequelize.close();
  } catch (error) {
    console.error("Course model test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testCourseModel();