
const User = require("../models/User");
const Student = require("../models/Student");
const Program = require("../models/Program");
const Curriculum = require("../models/Curriculum");

const {
  generateToken,
} = require("../services/jwtService");

const API_BASE =
  "http://localhost:5000/api";

async function apiRequest(
  endpoint,
  token,
  options = {}
) {
  const response = await fetch(
    `${API_BASE}${endpoint}`,
    {
      ...options,

      headers: {
        ...(options.body
          ? {
              "Content-Type":
                "application/json",
            }
          : {}),

        Authorization:
          `Bearer ${token}`,

        ...(options.headers || {}),
      },
    }
  );

  const contentType =
    response.headers.get(
      "content-type"
    ) || "";

  let data;

  if (
    contentType.includes(
      "application/json"
    )
  ) {
    data =
      await response.json();
  } else {
    data =
      await response.text();
  }

  if (!response.ok) {
    throw new Error(
      `${response.status} ${response.statusText}: ${
        typeof data === "object"
          ? JSON.stringify(data)
          : data
      }`
    );
  }

  return data;
}

async function testStudentAcademicApi() {
  try {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " SIMS Student Academic API Test"
    );
    console.log(
      "========================================"
    );

    /*
    |--------------------------------------------------------------------------
    | 1. Find an administrator
    |--------------------------------------------------------------------------
    */

    const admin =
      await User.findOne({
        where: {
          role: "ADMIN",
        },
      });

    if (!admin) {
      throw new Error(
        "No ADMIN user was found in the database."
      );
    }

    console.log("");
    console.log(
      `Admin: ${admin.email}`
    );

    /*
    |--------------------------------------------------------------------------
    | 2. Generate JWT
    |--------------------------------------------------------------------------
    */

    const token =
      generateToken({
        id: admin.id,
        email: admin.email,
        role: admin.role,
      });

    console.log(
      "JWT generated successfully."
    );

    /*
    |--------------------------------------------------------------------------
    | 3. Check backend health
    |--------------------------------------------------------------------------
    */

    const health =
      await fetch(
        `${API_BASE}/health`
      );

    if (!health.ok) {
      throw new Error(
        "SIMS backend health endpoint is not responding."
      );
    }

    console.log(
      "Backend health: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | 4. Get programs
    |--------------------------------------------------------------------------
    */

    const programs =
      await apiRequest(
        "/student-academic/programs",
        token
      );

    console.log("");
    console.log(
      `Available programs: ${
        programs.count
      }`
    );

    for (
      const program of
        programs.programs
    ) {
      console.log(
        `  ${program.code} - ${program.name}`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 5. Find BSE directly
    |--------------------------------------------------------------------------
    |
    | We use the database only to obtain the known ID.
    | The actual test is performed against the API.
    |
    */

    const program =
      await Program.findOne({
        where: {
          code: "BSE",
        },
      });

    if (!program) {
      throw new Error(
        "BSE program was not found."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 6. Get BSE curricula through API
    |--------------------------------------------------------------------------
    */

    const curriculumResponse =
      await apiRequest(
        `/student-academic/programs/${program.id}/curricula`,
        token
      );

    console.log("");
    console.log(
      `BSE curricula: ${
        curriculumResponse.count
      }`
    );

    for (
      const curriculum of
        curriculumResponse.curricula
    ) {
      console.log(
        `  ${curriculum.name} (${curriculum.version})`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 7. Find student
    |--------------------------------------------------------------------------
    */

    const student =
      await Student.findOne({
        where: {
          studentId:
            "MAU1400609",
        },
      });

    if (!student) {
      throw new Error(
        "Student MAU1400609 was not found."
      );
    }

    console.log("");
    console.log(
      `Student: ${student.studentId} - ${student.firstName} ${student.lastName}`
    );

    /*
    |--------------------------------------------------------------------------
    | 8. Get student through API
    |--------------------------------------------------------------------------
    */

    const before =
      await apiRequest(
        `/student-academic/student/${student.id}`,
        token
      );

    console.log("");
    console.log(
      "API student placement:"
    );

    console.log(
      `  Student : ${before.student.studentId}`
    );

    console.log(
      `  College : ${
        before.academic.college?.code ||
        "Not assigned"
      }`
    );

    console.log(
      `  Department : ${
        before.academic.department?.code ||
        "Not assigned"
      }`
    );

    console.log(
      `  Program : ${
        before.academic.program?.code ||
        "Not assigned"
      }`
    );

    console.log(
      `  Curriculum : ${
        before.academic.curriculum?.version ||
        "Not assigned"
      }`
    );

    /*
    |--------------------------------------------------------------------------
    | 9. Find curriculum version 1.0
    |--------------------------------------------------------------------------
    */

    const curriculum =
      await Curriculum.findOne({
        where: {
          programId:
            program.id,

          version: "1.0",
        },
      });

    if (!curriculum) {
      throw new Error(
        "BSE Curriculum 1.0 was not found."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 10. Test PUT endpoint
    |--------------------------------------------------------------------------
    */

    const updated =
      await apiRequest(
        `/student-academic/student/${student.id}`,
        token,
        {
          method: "PUT",

          body: JSON.stringify({
            programId:
              program.id,

            curriculumId:
              curriculum.id,
          }),
        }
      );

    console.log("");
    console.log(
      "PUT placement response:"
    );

    console.log(
      `  ${updated.message}`
    );

    /*
    |--------------------------------------------------------------------------
    | 11. Test final GET
    |--------------------------------------------------------------------------
    */

    const after =
      await apiRequest(
        `/student-academic/student/${student.id}`,
        token
      );

    console.log("");
    console.log(
      "Final API placement:"
    );

    console.log(
      `  Student    : ${after.student.studentId}`
    );

    console.log(
      `  College    : ${
        after.academic.college?.code ||
        "Not assigned"
      }`
    );

    console.log(
      `  Department : ${
        after.academic.department?.code ||
        "Not assigned"
      }`
    );

    console.log(
      `  Program    : ${
        after.academic.program?.code ||
        "Not assigned"
      }`
    );

    console.log(
      `  Curriculum : ${
        after.academic.curriculum?.name ||
        "Not assigned"
      }`
    );

    /*
    |--------------------------------------------------------------------------
    | 12. Validate result
    |--------------------------------------------------------------------------
    */

    const programValid =
      Number(
        after.academic.programId
      ) === Number(program.id);

    const curriculumValid =
      Number(
        after.academic.curriculumId
      ) === Number(
        curriculum.id
      );

    if (
      !programValid ||
      !curriculumValid
    ) {
      throw new Error(
        "API verification failed: placement IDs do not match."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Success
    |--------------------------------------------------------------------------
    */

    console.log("");
    console.log(
      "========================================"
    );

    console.log(
      "RESULT: STUDENT ACADEMIC API IS WORKING"
    );

    console.log(
      "========================================"
    );

    console.log("");
  } catch (error) {
    console.error("");
    console.error(
      "========================================"
    );

    console.error(
      "RESULT: API TEST FAILED"
    );

    console.error(
      error.message
    );

    console.error(
      "========================================"
    );

    process.exitCode = 1;
  } finally {
    /*
    |--------------------------------------------------------------------------
    | Close Sequelize
    |--------------------------------------------------------------------------
    */

    const sequelize =
      Student.sequelize;

    if (sequelize) {
      await sequelize.close();
    }
  }
}

testStudentAcademicApi();
