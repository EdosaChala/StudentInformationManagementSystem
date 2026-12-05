
const sequelize = require("../config/database");

const {
  College,
  Department,
  Program,
  Curriculum,
  CurriculumCourse,
} = require("../models");

async function createAcademicStructureTables() {
  try {
    console.log("========================================");
    console.log(" SIMS ACADEMIC STRUCTURE DATABASE SETUP");
    console.log("========================================");

    /*
    |--------------------------------------------------------------------------
    | Database connection
    |--------------------------------------------------------------------------
    */

    await sequelize.authenticate();

    console.log("Database connection: OK");

    /*
    |--------------------------------------------------------------------------
    | Create tables in dependency order
    |--------------------------------------------------------------------------
    */

    console.log("");
    console.log("Creating colleges table...");

    await College.sync();

    console.log("colleges table: OK");

    console.log("Creating departments table...");

    await Department.sync();

    console.log("departments table: OK");

    console.log("Creating programs table...");

    await Program.sync();

    console.log("programs table: OK");

    console.log("Creating curricula table...");

    await Curriculum.sync();

    console.log("curricula table: OK");

    console.log(
      "Creating curriculum_courses table..."
    );

    await CurriculumCourse.sync();

    console.log(
      "curriculum_courses table: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | Foreign key: Department -> College
    |--------------------------------------------------------------------------
    */

    console.log("");
    console.log(
      "Checking departments.collegeId foreign key..."
    );

    await sequelize.query(`
      DO $$
      BEGIN

        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname =
            'departments_collegeId_fkey'
        ) THEN

          ALTER TABLE "departments"

          ADD CONSTRAINT
            "departments_collegeId_fkey"

          FOREIGN KEY
            ("collegeId")

          REFERENCES
            "colleges" ("id")

          ON UPDATE CASCADE

          ON DELETE RESTRICT;

        END IF;

      END
      $$;
    `);

    console.log(
      "departments.collegeId foreign key: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | Foreign key: Program -> Department
    |--------------------------------------------------------------------------
    */

    console.log(
      "Checking programs.departmentId foreign key..."
    );

    await sequelize.query(`
      DO $$
      BEGIN

        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname =
            'programs_departmentId_fkey'
        ) THEN

          ALTER TABLE "programs"

          ADD CONSTRAINT
            "programs_departmentId_fkey"

          FOREIGN KEY
            ("departmentId")

          REFERENCES
            "departments" ("id")

          ON UPDATE CASCADE

          ON DELETE RESTRICT;

        END IF;

      END
      $$;
    `);

    console.log(
      "programs.departmentId foreign key: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | Foreign key: Curriculum -> Program
    |--------------------------------------------------------------------------
    */

    console.log(
      "Checking curricula.programId foreign key..."
    );

    await sequelize.query(`
      DO $$
      BEGIN

        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname =
            'curricula_programId_fkey'
        ) THEN

          ALTER TABLE "curricula"

          ADD CONSTRAINT
            "curricula_programId_fkey"

          FOREIGN KEY
            ("programId")

          REFERENCES
            "programs" ("id")

          ON UPDATE CASCADE

          ON DELETE RESTRICT;

        END IF;

      END
      $$;
    `);

    console.log(
      "curricula.programId foreign key: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | Foreign key: CurriculumCourse -> Curriculum
    |--------------------------------------------------------------------------
    */

    console.log(
      "Checking curriculum_courses.curriculumId foreign key..."
    );

    await sequelize.query(`
      DO $$
      BEGIN

        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname =
            'curriculum_courses_curriculumId_fkey'
        ) THEN

          ALTER TABLE "curriculum_courses"

          ADD CONSTRAINT
            "curriculum_courses_curriculumId_fkey"

          FOREIGN KEY
            ("curriculumId")

          REFERENCES
            "curricula" ("id")

          ON UPDATE CASCADE

          ON DELETE CASCADE;

        END IF;

      END
      $$;
    `);

    console.log(
      "curriculum_courses.curriculumId foreign key: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | Foreign key: CurriculumCourse -> Course
    |--------------------------------------------------------------------------
    */

    console.log(
      "Checking curriculum_courses.courseId foreign key..."
    );

    await sequelize.query(`
      DO $$
      BEGIN

        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname =
            'curriculum_courses_courseId_fkey'
        ) THEN

          ALTER TABLE "curriculum_courses"

          ADD CONSTRAINT
            "curriculum_courses_courseId_fkey"

          FOREIGN KEY
            ("courseId")

          REFERENCES
            "courses" ("id")

          ON UPDATE CASCADE

          ON DELETE RESTRICT;

        END IF;

      END
      $$;
    `);

    console.log(
      "curriculum_courses.courseId foreign key: OK"
    );

    /*
    |--------------------------------------------------------------------------
    | Verification
    |--------------------------------------------------------------------------
    */

    console.log("");
    console.log(
      "Verifying academic structure tables..."
    );

    const [tables] =
      await sequelize.query(`
        SELECT
          table_name

        FROM information_schema.tables

        WHERE table_schema = 'public'

        AND table_name IN (
          'colleges',
          'departments',
          'programs',
          'curricula',
          'curriculum_courses'
        )

        ORDER BY table_name;
      `);

    console.log(
      `Academic structure tables found: ${tables.length}/5`
    );

    if (tables.length !== 5) {
      throw new Error(
        "Not all five academic structure tables exist."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Final verification of columns
    |--------------------------------------------------------------------------
    */

    const [departmentColumns] =
      await sequelize.query(`
        SELECT column_name
        FROM information_schema.columns

        WHERE table_name =
          'departments'

        AND column_name =
          'collegeId';
      `);

    const [programColumns] =
      await sequelize.query(`
        SELECT column_name
        FROM information_schema.columns

        WHERE table_name =
          'programs'

        AND column_name =
          'departmentId';
      `);

    const [curriculumColumns] =
      await sequelize.query(`
        SELECT column_name
        FROM information_schema.columns

        WHERE table_name =
          'curricula'

        AND column_name =
          'programId';
      `);

    const [curriculumCourseColumns] =
      await sequelize.query(`
        SELECT column_name
        FROM information_schema.columns

        WHERE table_name =
          'curriculum_courses'

        AND column_name IN (
          'curriculumId',
          'courseId'
        );
      `);

    if (
      departmentColumns.length === 0
    ) {
      throw new Error(
        "departments.collegeId is missing."
      );
    }

    if (
      programColumns.length === 0
    ) {
      throw new Error(
        "programs.departmentId is missing."
      );
    }

    if (
      curriculumColumns.length === 0
    ) {
      throw new Error(
        "curricula.programId is missing."
      );
    }

    if (
      curriculumCourseColumns.length !==
      2
    ) {
      throw new Error(
        "curriculum_courses is missing curriculumId or courseId."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Success
    |--------------------------------------------------------------------------
    */

    console.log("");
    console.log("========================================");
    console.log(
      " ACADEMIC STRUCTURE DATABASE READY"
    );
    console.log("========================================");

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error("");
    console.error(
      "ACADEMIC STRUCTURE DATABASE SETUP FAILED"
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

createAcademicStructureTables();
