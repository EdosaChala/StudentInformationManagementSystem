const sequelize = require("../config/database");

async function main() {
  try {
    console.log("========================================");
    console.log(" SIMS Student Academic Schema Upgrade");
    console.log("========================================");

    await sequelize.authenticate();

    console.log("Database connection: OK");

    /*
    |--------------------------------------------------------------------------
    | STUDENTS TABLE
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "programId"
      INTEGER;
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "curriculumId"
      INTEGER;
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "studentId"
      VARCHAR(30);
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "userid"
      INTEGER;
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "firstName"
      VARCHAR(100);
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "lastName"
      VARCHAR(100);
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "email"
      VARCHAR(150);
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "dateOfBirth"
      DATE;
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "gender"
      VARCHAR(30);
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "phone"
      VARCHAR(50);
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "address"
      TEXT;
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "enrollmentDate"
      DATE;
    `);

    await sequelize.query(`
      ALTER TABLE "students"
      ADD COLUMN IF NOT EXISTS "status"
      VARCHAR(30);
    `);

    /*
    |--------------------------------------------------------------------------
    | UNIQUE STUDENT ID
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
      "students_student_id_unique"
      ON "students" ("studentId")
      WHERE "studentId" IS NOT NULL;
    `);

    /*
    |--------------------------------------------------------------------------
    | UNIQUE USER → STUDENT
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
      "students_userid_unique"
      ON "students" ("userid")
      WHERE "userid" IS NOT NULL;
    `);

    /*
    |--------------------------------------------------------------------------
    | Default student status
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      UPDATE "students"
      SET "status" = 'ACTIVE'
      WHERE "status" IS NULL;
    `);

    console.log(
      "programId column: OK"
    );

    console.log(
      "curriculumId column: OK"
    );

    console.log(
      "studentId column: OK"
    );

    console.log(
      "userid column: OK"
    );

    console.log(
      "Student academic columns: OK"
    );

    console.log(
      "Unique Student ID index: OK"
    );

    console.log(
      "Unique User/Student index: OK"
    );

    console.log("========================================");
    console.log(
      " Student Academic Schema Upgrade Complete"
    );
    console.log("========================================");

  } catch (error) {
    console.error(
      "Student academic schema upgrade failed:"
    );

    console.error(error);

    process.exitCode = 1;

  } finally {
    try {
      await sequelize.close();
    } catch {}
  }
}

main();