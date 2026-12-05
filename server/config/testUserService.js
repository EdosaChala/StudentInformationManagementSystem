const sequelize = require("./database");
const User = require("../models/User");
const { createUser } = require("../services/userService");

async function testUserService() {
  try {
    await sequelize.authenticate();

    const testEmail = `test.${Date.now()}@sims.local`;

    const user = await createUser({
      firstName: "Test",
      lastName: "User",
      email: testEmail,
      password: "TestPassword123!",
      role: "STUDENT",
    });

    console.log("User created successfully.");
    console.log("User ID:", user.id);
    console.log("Email:", user.email);
    console.log("Role:", user.role);

    if (user.password) {
      throw new Error("Password was returned in user data.");
    }

    console.log("Password is excluded from returned user data.");
    console.log("User service test passed.");

    await User.destroy({
      where: { id: user.id },
    });

    console.log("Test user removed successfully.");

    await sequelize.close();
  } catch (error) {
    console.error("User service test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testUserService();