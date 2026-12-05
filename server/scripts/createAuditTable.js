
const sequelize =
  require("../config/database");

const AuditLog =
  require("../models/AuditLog");

async function createAuditTable() {
  try {
    console.log(
      "Connecting to SIMS database..."
    );

    await sequelize.authenticate();

    console.log(
      "Database connection successful."
    );

    console.log(
      "Creating/checking audit_logs table..."
    );

    await AuditLog.sync();

    console.log(
      "audit_logs table is ready."
    );

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "Failed to create audit_logs table:"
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

createAuditTable();
