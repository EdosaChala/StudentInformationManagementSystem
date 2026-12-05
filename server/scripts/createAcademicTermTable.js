const sequelize = require("../config/database");
const AcademicTerm = require("../models/AcademicTerm");

async function createAcademicTermTable() {
  try {
    console.log(
      "Connecting to SIMS database..."
    );

    await sequelize.authenticate();

    console.log(
      "Database connection successful."
    );

    console.log(
      "Creating/checking academic_terms table..."
    );

    await AcademicTerm.sync();

    console.log(
      "academic_terms table is ready."
    );

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "Failed to create academic_terms table:"
    );

    console.error(error);

    try {
      await sequelize.close();
    } catch {}

    process.exit(1);
  }
}

createAcademicTermTable();