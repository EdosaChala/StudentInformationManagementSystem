
const sequelize = require("../config/database");
const CoursePrerequisite = require("../models/CoursePrerequisite");

async function createPrerequisiteTable() {
  try {
    console.log(
      "Connecting to SIMS database..."
    );

    await sequelize.authenticate();

    console.log(
      "Database connection successful."
    );

    console.log(
      "Creating/checking course_prerequisites table..."
    );

    await CoursePrerequisite.sync();

    console.log(
      "course_prerequisites table is ready."
    );

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "Failed to create course_prerequisites table:"
    );

    console.error(error);

    try {
      await sequelize.close();
    } catch {
      // Ignore close errors.
    }

    process.exit(1);
  }
}

createPrerequisiteTable();

