
const sequelize = require("../config/database");
const { GradeChangeRequest } = require("../models");

async function repairGradeGovernanceDatabase() {
  try {
    console.log("========================================");
    console.log(" SIMS GRADE GOVERNANCE DATABASE SETUP");
    console.log("========================================");

    await sequelize.authenticate();

    console.log("Database connection: OK");

    /*
    |--------------------------------------------------------------------------
    | Add grade locking columns
    |--------------------------------------------------------------------------
    */

    console.log("Adding grade lock columns...");

    await sequelize.query(`
      ALTER TABLE "grades"
      ADD COLUMN IF NOT EXISTS "isLocked"
      BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    await sequelize.query(`
      ALTER TABLE "grades"
      ADD COLUMN IF NOT EXISTS "lockedAt"
      TIMESTAMPTZ NULL;
    `);

    await sequelize.query(`
      ALTER TABLE "grades"
      ADD COLUMN IF NOT EXISTS "lockedBy"
      INTEGER NULL;
    `);

    console.log(
      "Grade lock columns: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | Foreign key for lockedBy
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      DO $$
      BEGIN

        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname =
            'grades_lockedBy_fkey'
        ) THEN

          ALTER TABLE "grades"

          ADD CONSTRAINT
            "grades_lockedBy_fkey"

          FOREIGN KEY
            ("lockedBy")

          REFERENCES
            "users" ("id")

          ON UPDATE CASCADE

          ON DELETE SET NULL;

        END IF;

      END
      $$;
    `);

    /*
    |--------------------------------------------------------------------------
    | Lock existing grades
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      UPDATE "grades"
      SET "isLocked" = TRUE
      WHERE "isLocked" = FALSE;
    `);

    console.log(
      "Existing grades have been locked."
    );

    /*
    |--------------------------------------------------------------------------
    | Create grade change request table
    |--------------------------------------------------------------------------
    */

    console.log(
      "Creating grade_change_requests..."
    );

    await GradeChangeRequest.sync({
      alter: true,
    });

    console.log(
      "grade_change_requests table: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    */

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS
      "grades_isLocked_idx"

      ON "grades"
      ("isLocked");
    `);

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS
      "grade_change_requests_status_idx"

      ON "grade_change_requests"
      ("status");
    `);

    /*
    |--------------------------------------------------------------------------
    | Verification
    |--------------------------------------------------------------------------
    */

    const [lockColumn] =
      await sequelize.query(`
        SELECT column_name
        FROM information_schema.columns

        WHERE table_name = 'grades'
        AND column_name = 'isLocked';
      `);

    if (lockColumn.length === 0) {
      throw new Error(
        'grades.isLocked was not created.'
      );
    }

    const [requestTable] =
      await sequelize.query(`
        SELECT table_name
        FROM information_schema.tables

        WHERE table_schema = 'public'
        AND table_name =
          'grade_change_requests';
      `);

    if (requestTable.length === 0) {
      throw new Error(
        'grade_change_requests table was not created.'
      );
    }

    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " GRADE GOVERNANCE DATABASE READY"
    );
    console.log(
      "========================================"
    );

    await sequelize.close();

    process.exit(0);
  } catch (error) {
    console.error("");
    console.error(
      "GRADE GOVERNANCE DATABASE SETUP FAILED"
    );

    console.error(
      "Name:",
      error.name
    );

    console.error(
      "Message:",
      error.message
    );

    if (error.original) {
      console.error(
        "PostgreSQL:",
        error.original.message
      );
    }

    if (error.sql) {
      console.error(
        "SQL:",
        error.sql
      );
    }

    try {
      await sequelize.close();
    } catch {}

    process.exit(1);
  }
}

repairGradeGovernanceDatabase();
