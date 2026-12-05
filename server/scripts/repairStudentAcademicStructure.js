const sequelize = require("../config/database");

async function repairStudentAcademicStructure() {
  try {
    await sequelize.authenticate();

    console.log("Database connected.");
    console.log("Repairing students academic structure...");

    // ---------------------------------------------------------
    // 1. Add programId column
    // ---------------------------------------------------------
    await sequelize.query(`
      ALTER TABLE students
      ADD COLUMN IF NOT EXISTS "programId" INTEGER;
    `);

    console.log('Checked students."programId".');

    // ---------------------------------------------------------
    // 2. Add curriculumId column
    // ---------------------------------------------------------
    await sequelize.query(`
      ALTER TABLE students
      ADD COLUMN IF NOT EXISTS "curriculumId" INTEGER;
    `);

    console.log('Checked students."curriculumId".');

    // ---------------------------------------------------------
    // 3. Add program foreign key
    // ---------------------------------------------------------
    const [programConstraint] = await sequelize.query(`
      SELECT 1
      FROM pg_constraint
      WHERE conname = 'fk_students_program'
        AND conrelid = 'students'::regclass;
    `);

    if (programConstraint.length === 0) {
      await sequelize.query(`
        ALTER TABLE students
        ADD CONSTRAINT fk_students_program
        FOREIGN KEY ("programId")
        REFERENCES programs(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL;
      `);

      console.log("Added program foreign key.");
    } else {
      console.log("Program foreign key already exists.");
    }

    // ---------------------------------------------------------
    // 4. Add curriculum foreign key
    // ---------------------------------------------------------
    const [curriculumConstraint] = await sequelize.query(`
      SELECT 1
      FROM pg_constraint
      WHERE conname = 'fk_students_curriculum'
        AND conrelid = 'students'::regclass;
    `);

    if (curriculumConstraint.length === 0) {
      await sequelize.query(`
        ALTER TABLE students
        ADD CONSTRAINT fk_students_curriculum
        FOREIGN KEY ("curriculumId")
        REFERENCES curricula(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL;
      `);

      console.log("Added curriculum foreign key.");
    } else {
      console.log("Curriculum foreign key already exists.");
    }

    // ---------------------------------------------------------
    // 5. Add indexes
    // ---------------------------------------------------------
    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_students_program_id
      ON students ("programId");
    `);

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_students_curriculum_id
      ON students ("curriculumId");
    `);

    console.log("Academic structure indexes checked.");

    // ---------------------------------------------------------
    // 6. Verify columns
    // ---------------------------------------------------------
    const [columns] = await sequelize.query(`
      SELECT
        column_name,
        data_type
      FROM information_schema.columns
      WHERE table_name = 'students'
        AND column_name IN ('programId', 'curriculumId')
      ORDER BY column_name;
    `);

    console.log("");
    console.log("Academic columns found:");

    for (const column of columns) {
      console.log(
        `- ${column.column_name} (${column.data_type})`
      );
    }

    // ---------------------------------------------------------
    // 7. Verify foreign keys
    // ---------------------------------------------------------
    const [foreignKeys] = await sequelize.query(`
      SELECT
        tc.constraint_name,
        kcu.column_name,
        ccu.table_name AS referenced_table,
        ccu.column_name AS referenced_column
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      WHERE tc.table_name = 'students'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name IN ('programId', 'curriculumId')
      ORDER BY kcu.column_name;
    `);

    console.log("");
    console.log("Academic foreign keys found:");

    if (foreignKeys.length === 0) {
      console.log("No academic foreign keys found.");
    } else {
      for (const fk of foreignKeys) {
        console.log(
          `- ${fk.column_name} -> ${fk.referenced_table}.${fk.referenced_column}`
        );
      }
    }

    console.log("");
    console.log(
      "RESULT: Student academic structure repair completed successfully."
    );

    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error("");
    console.error("Student academic structure repair failed.");
    console.error(error.message);

    try {
      await sequelize.close();
    } catch (_) {}

    process.exit(1);
  }
}

repairStudentAcademicStructure();