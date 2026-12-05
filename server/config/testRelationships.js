const {
  User,
  Student,
  Course,
  Enrollment,
  Grade,
} = require("../models");

async function testRelationships() {
  try {
    console.log("Testing SIMS model relationships...");

    console.log(
      "Student -> Enrollment:",
      Student.associations.enrollments !== undefined
    );

    console.log(
      "Enrollment -> Student:",
      Enrollment.associations.student !== undefined
    );

    console.log(
      "Course -> Enrollment:",
      Course.associations.enrollments !== undefined
    );

    console.log(
      "Enrollment -> Course:",
      Enrollment.associations.course !== undefined
    );

    console.log(
      "Enrollment -> Grade:",
      Enrollment.associations.grade !== undefined
    );

    console.log(
      "Grade -> Enrollment:",
      Grade.associations.enrollment !== undefined
    );

    console.log(
      "User -> Course:",
      User.associations.courses !== undefined
    );

    console.log(
      "Course -> User:",
      Course.associations.faculty !== undefined
    );

    console.log(
      "User -> Grade:",
      User.associations.grades !== undefined
    );

    console.log(
      "Grade -> User:",
      Grade.associations.faculty !== undefined
    );

    console.log("Relationship test completed successfully.");
  } catch (error) {
    console.error("Relationship test failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testRelationships();