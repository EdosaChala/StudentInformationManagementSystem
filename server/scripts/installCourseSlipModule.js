const {
  sequelize,
} = require("../models");

const Student =
  require("../models/Student");

const CourseSlipBatch =
  require("../models/CourseSlipBatch");

const CourseSlip =
  require("../models/CourseSlip");

const CourseSlipItem =
  require("../models/CourseSlipItem");

const Notification =
  require("../models/Notification");

async function addStudentYearLevel() {
  const queryInterface =
    sequelize.getQueryInterface();

  const tableName =
    "Students";

  const description =
    await queryInterface.describeTable(
      tableName
    );

  if (
    !description.yearLevel
  ) {
    console.log(
      "Adding Students.yearLevel..."
    );

    await queryInterface.addColumn(
      tableName,

      "yearLevel",

      {
        type:
          require("sequelize").DataTypes.INTEGER,

        allowNull: true,
      }
    );

    console.log(
      "Students.yearLevel added."
    );
  } else {
    console.log(
      "Students.yearLevel already exists."
    );
  }
}

async function install() {
  try {
    console.log(
      "========================================"
    );

    console.log(
      " SIMS Course Slip Module Installation"
    );

    console.log(
      "========================================"
    );

    await sequelize.authenticate();

    console.log(
      "Database connection: OK"
    );

    await addStudentYearLevel();

    /*
      Create tables without modifying
      existing unrelated tables.
    */

    await CourseSlipBatch.sync();

    console.log(
      "CourseSlipBatches: OK"
    );

    await CourseSlip.sync();

    console.log(
      "CourseSlips: OK"
    );

    await CourseSlipItem.sync();

    console.log(
      "CourseSlipItems: OK"
    );

    await Notification.sync();

    console.log(
      "Notifications: OK"
    );

    console.log(
      "========================================"
    );

    console.log(
      " Course Slip Module installed"
    );

    console.log(
      "========================================"
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "Course Slip installation failed:"
    );

    console.error(
      error
    );

    process.exit(1);
  }
}

install();