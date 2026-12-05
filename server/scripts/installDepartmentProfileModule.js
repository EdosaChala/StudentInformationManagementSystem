const sequelize = require("../config/database");
const Department = require("../models/Department");
const DepartmentSetting = require("../models/DepartmentSetting");

async function install() {
  try {
    console.log("");
    console.log("==============================================");
    console.log(" Installing Department Profile & Settings");
    console.log("==============================================");

    // Test database connection
    await sequelize.authenticate();

    console.log("✅ PostgreSQL connection successful.");

    // Create the department_settings table if it does not exist
    await DepartmentSetting.sync();

    console.log("✅ department_settings table ready.");

    // Load all existing departments
    const departments = await Department.findAll({
      attributes: ["id", "name", "code"],
      order: [["id", "ASC"]],
    });

    let created = 0;
    let existing = 0;

    // Create default settings for every existing department
    for (const department of departments) {
      const [, wasCreated] =
        await DepartmentSetting.findOrCreate({
          where: {
            departmentId: department.id,
          },

          defaults: {
            departmentId: department.id,
            minimumPassingGrade: 2.0,
            gradingScale: "STANDARD_4_POINT",
            registrationPolicy: "TERM_CONTROLLED",
            remarks: null,
            updatedBy: null,
          },
        });

      if (wasCreated) {
        created++;

        console.log(
          `✅ Default settings created for ${department.code} - ${department.name}`
        );
      } else {
        existing++;

        console.log(
          `ℹ️ Settings already exist for ${department.code} - ${department.name}`
        );
      }
    }

    console.log("");
    console.log("----------------------------------------------");
    console.log(`Departments checked : ${departments.length}`);
    console.log(`Settings created    : ${created}`);
    console.log(`Already existed     : ${existing}`);
    console.log("----------------------------------------------");
    console.log("");
    console.log(
      "✅ Department Profile module installation completed successfully."
    );
  } catch (error) {
    console.error("");
    console.error(
      "❌ Department Profile module installation failed."
    );
    console.error("");

    console.error(error);
  } finally {
    await sequelize.close();
  }
}

install();