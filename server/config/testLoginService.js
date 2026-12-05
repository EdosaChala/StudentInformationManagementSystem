const sequelize = require("./database");
const User = require("../models/User");
const { createUser } = require("../services/userService");
const { loginUser } = require("../services/authService");

async function testLoginService() {
  let testUser;

  try {
    await sequelize.authenticate();

    const testEmail = `login.${Date.now()}@sims.local`;
    const testPassword = "LoginTest123!";

    testUser = await createUser({
      firstName: "Login",
      lastName: "Test",
      email: testEmail,
      password: testPassword,
      role: "STUDENT",
    });

    console.log("Test user created successfully.");

    const loginResult = await loginUser(
      testEmail,
      testPassword
    );

    console.log("Login successful.");
    console.log("JWT received:", !!loginResult.token);
    console.log("User ID:", loginResult.user.id);
    console.log("Email:", loginResult.user.email);
    console.log("Role:", loginResult.user.role);

    if (!loginResult.token) {
      throw new Error("JWT token was not returned.");
    }

    if (loginResult.user.email !== testEmail) {
      throw new Error("Logged-in user email is incorrect.");
    }

    if (loginResult.user.role !== "STUDENT") {
      throw new Error("Logged-in user role is incorrect.");
    }

    if (loginResult.user.password) {
      throw new Error("Password was exposed in login response.");
    }

    console.log("Password is not exposed in login response.");
    console.log("Login service test passed.");
  } catch (error) {
    console.error("Login service test failed.");
    console.error(error.message);

    process.exitCode = 1;
  } finally {
    if (testUser) {
      await User.destroy({
        where: { id: testUser.id },
      });

      console.log("Test user removed successfully.");
    }

    await sequelize.close();
  }
}

testLoginService();