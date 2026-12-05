const sequelize = require("./database");
const Grade = require("../models/Grade");

async function testGradeModel() {
  try {
    await sequelize.authenticate();

    await Grade.sync();

    console.log("Grade model connected successfully.");
    console.log("Grades table created successfully.");

    await sequelize.close();
  } catch (error) {
    console.error("Grade model test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testGradeModel();