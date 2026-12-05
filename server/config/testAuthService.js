const {
  hashPassword,
  comparePassword,
} = require("../services/authService");

async function testAuthService() {
  try {
    const plainPassword = "TestPassword123!";

    const hashedPassword = await hashPassword(plainPassword);

    console.log("Password hashed successfully.");
    console.log("Original password:", plainPassword);
    console.log("Hashed password:", hashedPassword);

    const correctPassword = await comparePassword(
      plainPassword,
      hashedPassword
    );

    const incorrectPassword = await comparePassword(
      "WrongPassword123!",
      hashedPassword
    );

    console.log("Correct password comparison:", correctPassword);
    console.log("Incorrect password comparison:", incorrectPassword);

    if (!correctPassword || incorrectPassword) {
      throw new Error("Password comparison test failed.");
    }

    console.log("Authentication service test passed.");
  } catch (error) {
    console.error("Authentication service test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testAuthService();