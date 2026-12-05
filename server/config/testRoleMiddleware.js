const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

function createResponse() {
  return {
    statusCode: null,
    body: null,

    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    },
  };
}

async function testRoleMiddleware() {
  try {
    // Test 1: Allowed role
    const allowedReq = {
      user: {
        id: 1,
        email: "admin@sims.local",
        role: "ADMIN",
      },
    };

    const allowedRes = createResponse();

    let allowedNextCalled = false;

    authorizeRoles("ADMIN", "REGISTRAR")(
      allowedReq,
      allowedRes,
      () => {
        allowedNextCalled = true;
      }
    );

    if (!allowedNextCalled) {
      throw new Error("Allowed role was incorrectly denied.");
    }

    console.log("Allowed-role test passed.");

    // Test 2: Denied role
    const deniedReq = {
      user: {
        id: 2,
        email: "student@sims.local",
        role: "STUDENT",
      },
    };

    const deniedRes = createResponse();

    let deniedNextCalled = false;

    authorizeRoles("ADMIN", "REGISTRAR")(
      deniedReq,
      deniedRes,
      () => {
        deniedNextCalled = true;
      }
    );

    if (deniedNextCalled) {
      throw new Error("Unauthorized role was incorrectly allowed.");
    }

    if (deniedRes.statusCode !== 403) {
      throw new Error("Unauthorized role did not receive HTTP 403.");
    }

    console.log("Denied-role test passed.");

    // Test 3: Unauthenticated request
    const unauthenticatedReq = {};

    const unauthenticatedRes = createResponse();

    let unauthenticatedNextCalled = false;

    authorizeRoles("ADMIN")(
      unauthenticatedReq,
      unauthenticatedRes,
      () => {
        unauthenticatedNextCalled = true;
      }
    );

    if (unauthenticatedNextCalled) {
      throw new Error("Unauthenticated request was incorrectly allowed.");
    }

    if (unauthenticatedRes.statusCode !== 401) {
      throw new Error("Unauthenticated request did not receive HTTP 401.");
    }

    console.log("Unauthenticated test passed.");

    console.log("Role authorization middleware test passed.");
  } catch (error) {
    console.error("Role authorization middleware test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testRoleMiddleware();