const sequelize = require("./config/database");

async function addDepartmentId() {
  try {
    await sequelize.query(
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "departmentId" INTEGER;
    );

    console.log("? departmentId column added successfully to users table.");
  } catch (error) {
    console.error("? Error:", error);
  } finally {
    await sequelize.close();
  }
}

addDepartmentId();
