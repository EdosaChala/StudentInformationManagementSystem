const sequelize = require("./database");
const Course = require("../models/Course");

async function addCourseFaculty() {
  try {
    await sequelize.authenticate();

    const queryInterface = sequelize.getQueryInterface();

    const tableDescription = await queryInterface.describeTable("courses");

    if (!tableDescription.facultyId) {
      await queryInterface.addColumn("courses", "facultyId", {
        type: require("sequelize").DataTypes.INTEGER,
        allowNull: true,
      });

      console.log("facultyId column added to courses.");
    } else {
      console.log("facultyId column already exists.");
    }

    await sequelize.close();
    console.log("Course faculty setup completed successfully.");
  } catch (error) {
    console.error("Course faculty setup failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

addCourseFaculty();