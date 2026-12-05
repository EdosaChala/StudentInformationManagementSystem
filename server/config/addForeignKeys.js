const sequelize = require("./database");

async function addForeignKeys() {
  try {
    await sequelize.authenticate();

    const queryInterface = sequelize.getQueryInterface();

    await queryInterface.addConstraint("enrollments", {
      fields: ["studentId"],
      type: "foreign key",
      name: "fk_enrollments_student",
      references: {
        table: "students",
        field: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    });

    await queryInterface.addConstraint("enrollments", {
      fields: ["courseId"],
      type: "foreign key",
      name: "fk_enrollments_course",
      references: {
        table: "courses",
        field: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    });

    await queryInterface.addConstraint("grades", {
      fields: ["enrollmentId"],
      type: "foreign key",
      name: "fk_grades_enrollment",
      references: {
        table: "enrollments",
        field: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    });

    await queryInterface.addConstraint("grades", {
      fields: ["facultyId"],
      type: "foreign key",
      name: "fk_grades_faculty",
      references: {
        table: "users",
        field: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    });

    await queryInterface.addConstraint("courses", {
      fields: ["facultyId"],
      type: "foreign key",
      name: "fk_courses_faculty",
      references: {
        table: "users",
        field: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
    });

    console.log("All foreign-key constraints added successfully.");

    await sequelize.close();
  } catch (error) {
    console.error("Foreign-key setup failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

addForeignKeys();