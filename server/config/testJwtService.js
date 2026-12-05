const {
  generateToken,
  verifyToken,
} = require("../services/jwtService");

async function testJwtService() {
  try {
    const testUser = {
      id: 1,
      email: "test@sims.local",
      role: "STUDENT",
    };

    const token = generateToken(testUser);

    console.log("JWT generated successfully.");
    console.log("Token:", token);

    const decoded = verifyToken(token);

    console.log("JWT verified successfully.");
    console.log("User ID:", decoded.id);
    console.log("Email:", decoded.email);
    console.log("Role:", decoded.role);

    if (
      decoded.id !== testUser.id ||
      decoded.email !== testUser.email ||
      decoded.role !== testUser.role
    ) {
      throw new Error("JWT payload verification failed.");
    }

    console.log("JWT service test passed.");
  } catch (error) {
    console.error("JWT service test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testJwtService();