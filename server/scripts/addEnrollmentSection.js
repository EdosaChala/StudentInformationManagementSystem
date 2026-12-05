
const sequelize = require("../config/database");

async function addEnrollmentSection() {
  try {
    console.log(
      "Connecting to SIMS database..."
    );

    await sequelize.authenticate();

    console.log(
      "Database connection successful."
    );

    console.log(
      "Adding courseSectionId to enrollments..."
    );

    await sequelize.query(`
      ALTER TABLE "enrollments"
      ADD COLUMN IF NOT EXISTS "courseSectionId" INTEGER;
    `);

    console.log(
      "Adding foreign key..."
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
          FOREIGN KEY ("courseSectionId")
          REFERENCES "course_sections" ("id")
          ON UPDATE CASCADE
          ON DELETE SET NULL;

        END IF;
      END
      $$;
    `);

    console.log(
      "Adding index..."
    );

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS
      "enrollments_courseSectionId_idx"
      ON "enrollments" ("courseSectionId");
    `);

    console.log(
      "Enrollment section migration completed successfully."
    );

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "Enrollment section migration failed:"
    );

    console.error(error);

    try {
      await sequelize.close();
    } catch {}

    process.exit(1);
  }
}

addEnrollmentSection();

