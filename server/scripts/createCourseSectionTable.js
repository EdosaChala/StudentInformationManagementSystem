const sequelize = require("../config/database");

const {
  CourseSection,
} = require("../models");

async function createCourseSectionTable() {
  try {
    console.log(
      "Connecting to SIMS database..."
    );

    await sequelize.authenticate();

    console.log(
      "Database connection successful."
    );

    console.log(
      "Creating course_sections table..."
    );

    await CourseSection.sync();

    console.log(
      "course_sections table created successfully."
    );

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "Failed to create course_sections table:"
    );

    console.error(error);

    try {
      await sequelize.close();
    } catch {}

    process.exit(1);
  }
}

createCourseSectionTable();