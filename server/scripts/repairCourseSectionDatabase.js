const sequelize = require("../config/database");

const {
  CourseSection,
} = require("../models");

async function repairDatabase() {
  try {
    console.log(
      "========================================"
    );
    console.log(
      " SIMS Course Section Database Repair"
    );
    console.log(
      "========================================"
    );

    /*
    |--------------------------------------------------------------------------
    | 1. Test connection
    |--------------------------------------------------------------------------
    */

    await sequelize.authenticate();

    console.log(
      "Database connection: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | 2. Create / update course_sections
    |--------------------------------------------------------------------------
    */

    console.log(
      "Synchronizing course_sections..."
    );

    await CourseSection.sync({
      alter: true,
    });

    console.log(
      "course_sections table: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | 3. Add courseSectionId to enrollments
    |--------------------------------------------------------------------------
    */

    console.log(
      "Checking enrollments.courseSectionId..."
    );

    await sequelize.query(`
      ALTER TABLE "enrollments"
      ADD COLUMN IF NOT EXISTS "courseSectionId"
      INTEGER;
    `);

    console.log(
      "enrollments.courseSectionId: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | 4. Add foreign key
    |--------------------------------------------------------------------------
    */

    console.log(
      "Checking enrollment foreign key..."
    );

    await sequelize.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname =
            'enrollments_courseSectionId_fkey'
        ) THEN

          ALTER TABLE "enrollments"

          ADD CONSTRAINT
            "enrollments_courseSectionId_fkey"

          FOREIGN KEY
            ("courseSectionId")

          REFERENCES
            "course_sections" ("id")

          ON UPDATE CASCADE
          ON DELETE SET NULL;

        END IF;
      END
      $$;
    `);

    console.log(
      "Enrollment foreign key: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | 5. Add index
    |--------------------------------------------------------------------------
    */

    console.log(
      "Checking enrollment section index..."
    );

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS
        "enrollments_courseSectionId_idx"

      ON "enrollments"
        ("courseSectionId");
    `);

    console.log(
      "Enrollment section index: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | 6. Verify column exists
    |--------------------------------------------------------------------------
    */

    const [columns] =
      await sequelize.query(`
        SELECT
          column_name,
          data_type

        FROM information_schema.columns

        WHERE table_name = 'enrollments'
          AND column_name = 'courseSectionId';
      `);

    if (columns.length === 0) {
      throw new Error(
        "courseSectionId was not found after repair."
      );
    }

    console.log(
      "Verified courseSectionId exists."
    );

    /*
    |--------------------------------------------------------------------------
    | Finish
    |--------------------------------------------------------------------------
    */

    console.log("");
    console.log(
      "Course Section database repair completed successfully."
    );

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error("");
    console.error(
      "COURSE SECTION DATABASE REPAIR FAILED"
    );

    console.error(
      "Name:",
      error.name
    );

    console.error(
      "Message:",
      error.message
    );

    console.error(
      "Original:",
      error.original?.message
    );

    console.error(
      "SQL:",
      error.sql
    );

    try {
      await sequelize.close();
    } catch {}

    process.exit(1);
  }
}

repairDatabase();