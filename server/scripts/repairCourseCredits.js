
const sequelize = require("../config/database");

async function repairCourseCredits() {
  const transaction =
    await sequelize.transaction();

  try {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " SIMS Course Credits Database Repair"
    );
    console.log(
      "========================================"
    );

    /*
    |--------------------------------------------------------------------------
    | 1. Verify courses table
    |--------------------------------------------------------------------------
    */

    const [tableCheck] =
      await sequelize.query(
        `
        SELECT EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_schema = 'public'
            AND table_name = 'courses'
        ) AS "exists";
        `,
        {
          transaction,
        }
      );

    if (!tableCheck[0].exists) {
      throw new Error(
        "The courses table does not exist."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Read existing course columns
    |--------------------------------------------------------------------------
    */

    const [columns] =
      await sequelize.query(
        `
        SELECT
          column_name,
          data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'courses'
        ORDER BY ordinal_position;
        `,
        {
          transaction,
        }
      );

    const columnNames =
      columns.map(
        (column) =>
          column.column_name
      );

    console.log("");
    console.log(
      "Existing course columns:"
    );

    for (const column of columns) {
      console.log(
        `  ${column.column_name} (${column.data_type})`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 3. Create credits column if missing
    |--------------------------------------------------------------------------
    */

    const hasCredits =
      columnNames.includes(
        "credits"
      );

    if (!hasCredits) {
      await sequelize.query(
        `
        ALTER TABLE courses
        ADD COLUMN credits NUMERIC(5,2)
        NOT NULL
        DEFAULT 0;
        `,
        {
          transaction,
        }
      );

      console.log("");
      console.log(
        'Created courses."credits".'
      );
    } else {
      console.log("");
      console.log(
        'courses."credits" already exists.'
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 4. Try to migrate an existing credit column
    |--------------------------------------------------------------------------
    |
    | Different versions of the Course model may have used names such as:
    |
    | creditHours
    | credit_hours
    | credit
    |
    | We only copy from one if it actually exists.
    |
    */

    const possibleExistingColumns = [
      "creditHours",
      "credit_hours",
      "credit",
    ];

    let sourceColumn = null;

    for (
      const candidate of
        possibleExistingColumns
    ) {
      if (
        columnNames.includes(
          candidate
        )
      ) {
        sourceColumn = candidate;
        break;
      }
    }

    if (
      sourceColumn &&
      !hasCredits
    ) {
      await sequelize.query(
        `
        UPDATE courses
        SET credits = COALESCE(
          CAST("${sourceColumn}" AS NUMERIC),
          0
        );
        `,
        {
          transaction,
        }
      );

      console.log(
        `Migrated existing values from "${sourceColumn}" to "credits".`
      );
    } else if (
      !sourceColumn
    ) {
      console.log(
        "No existing credit column was found."
      );

      console.log(
        "Existing courses will keep the safe default of 0 credits until their credit values are entered."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 5. Normalize invalid values
    |--------------------------------------------------------------------------
    */

    await sequelize.query(
      `
      UPDATE courses
      SET credits = 0
      WHERE credits IS NULL
         OR credits < 0;
      `,
      {
        transaction,
      }
    );

    /*
    |--------------------------------------------------------------------------
    | 6. Show current courses
    |--------------------------------------------------------------------------
    */

    const [courses] =
      await sequelize.query(
        `
        SELECT
          id,
          "courseCode",
          "courseName",
          credits
        FROM courses
        ORDER BY id;
        `,
        {
          transaction,
        }
      );

    console.log("");
    console.log(
      "Current course credit values:"
    );

    for (const course of courses) {
      console.log(
        `  [${course.id}] ${course.courseCode} - ${course.courseName} -> ${course.credits} credits`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 7. Commit
    |--------------------------------------------------------------------------
    */

    await transaction.commit();

    console.log("");
    console.log(
      "Course credits repair completed successfully."
    );

    console.log("");
    console.log(
      "========================================"
    );
  } catch (error) {
    await transaction.rollback();

    console.error("");
    console.error(
      "Course credits repair failed."
    );

    console.error(
      error
    );

    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

repairCourseCredits();
