const sequelize = require("../config/database");

async function createGraduationTable() {
  try {
    await sequelize.authenticate();

    console.log("Database connected.");

    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS graduations (
        id SERIAL PRIMARY KEY,

        "studentId" INTEGER NOT NULL,

        "curriculumId" INTEGER NOT NULL,

        "applicationDate" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

        status VARCHAR(30) NOT NULL DEFAULT 'APPLIED'
          CHECK (
            status IN (
              'APPLIED',
              'UNDER_REVIEW',
              'APPROVED',
              'REJECTED',
              'COMPLETED'
            )
          ),

        eligible BOOLEAN NOT NULL DEFAULT FALSE,

        "requiredCredits" NUMERIC(6,2) NOT NULL DEFAULT 0,

        "earnedCredits" NUMERIC(6,2) NOT NULL DEFAULT 0,

        "remainingCredits" NUMERIC(6,2) NOT NULL DEFAULT 0,

        "completionPercentage" NUMERIC(5,2) NOT NULL DEFAULT 0,

        "missingCourses" JSONB NOT NULL DEFAULT '[]'::jsonb,

        notes TEXT,

        "approvedBy" INTEGER NULL,

        "reviewedAt" TIMESTAMP NULL,

        "graduatedAt" TIMESTAMP NULL,

        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

        "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT fk_graduation_student
          FOREIGN KEY ("studentId")
          REFERENCES students(id)
          ON DELETE CASCADE,

        CONSTRAINT fk_graduation_curriculum
          FOREIGN KEY ("curriculumId")
          REFERENCES curricula(id)
          ON DELETE RESTRICT,

        CONSTRAINT fk_graduation_approved_by
          FOREIGN KEY ("approvedBy")
          REFERENCES users(id)
          ON DELETE SET NULL
      );
    `);

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_graduations_student
      ON graduations ("studentId");
    `);

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_graduations_curriculum
      ON graduations ("curriculumId");
    `);

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_graduations_status
      ON graduations (status);
    `);

    console.log("Graduation table created/verified successfully.");

    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error("Failed to create graduation table:");
    console.error(error.message);

    try {
      await sequelize.close();
    } catch (_) {}

    process.exit(1);
  }
}

createGraduationTable();