const sequelize = require("./database");
const User = require("../models/User");

async function testUserModel() {
  try {
    await sequelize.authenticate();

    await User.sync();

    console.log("User model connected successfully.");
    console.log("Users table created successfully.");

    await sequelize.close();
  } catch (error) {
    console.error("User model test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testUserModel();