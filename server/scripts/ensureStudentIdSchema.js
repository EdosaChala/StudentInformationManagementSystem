const sequelize = require("../config/database");

async function main() {
  try {
    console.log("========================================");
    console.log(" SIMS Student ID Schema Upgrade");
    console.log("========================================");

    await sequelize.authenticate();

    console.log("Database connection: OK");

    /*
    |--------------------------------------------------------------------------
    | Freshman Eligibility Student ID
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      ALTER TABLE "freshman_eligibilities"
      ADD COLUMN IF NOT EXISTS "studentId"
      VARCHAR(30);
    `);

    /*
    |--------------------------------------------------------------------------
    | Unique Student ID in Freshman Eligibility
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
      "freshman_eligibilities_student_id_unique"
      ON "freshman_eligibilities" ("studentId")
      WHERE "studentId" IS NOT NULL;
    `);

    /*
    |--------------------------------------------------------------------------
    | Unique Student ID in Students Table
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
      "students_student_id_unique"
      ON "students" ("studentId")
      WHERE "studentId" IS NOT NULL;
    `);

    console.log(
      "Freshman eligibility studentId column: OK"
    );

    console.log(
      "Freshman eligibility unique index: OK"
    );

    console.log(
      "Students studentId unique index: OK"
    );

    console.log("========================================");
    console.log(" Student ID Schema Upgrade Complete");
    console.log("========================================");

    await sequelize.close();
  } catch (error) {
    console.error(
      "Student ID schema upgrade failed:"
    );

    console.error(error);

    try {
      await sequelize.close();
    } catch {}

    process.exitCode = 1;
  }
}

main();