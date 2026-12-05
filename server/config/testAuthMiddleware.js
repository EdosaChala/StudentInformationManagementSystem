const {
  generateToken,
} = require("../services/jwtService");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

async function testAuthMiddleware() {
  try {
    const testUser = {
      id: 100,
      email: "middleware@sims.local",
      role: "STUDENT",
    };

    const token = generateToken(testUser);

    const req = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    };

    const res = {
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },

      json(data) {
        this.body = data;
        return this;
      },
    };

    let nextCalled = false;

    function next() {
      nextCalled = true;
    }

    authenticateToken(req, res, next);

    if (!nextCalled) {
      throw new Error("Authentication middleware did not call next().");
    }

    if (!req.user) {
      throw new Error("Authenticated user was not attached to req.user.");
    }

    if (req.user.id !== testUser.id) {
      throw new Error("Authenticated user ID is incorrect.");
    }

    if (req.user.role !== testUser.role) {
      throw new Error("Authenticated user role is incorrect.");
    }

    console.log("JWT authentication middleware passed.");
    console.log("Authenticated user ID:", req.user.id);
    console.log("Authenticated user role:", req.user.role);
    console.log("Authentication middleware test passed.");
  } catch (error) {
    console.error("Authentication middleware test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testAuthMiddleware();