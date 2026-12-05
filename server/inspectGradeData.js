const sequelize = require("./config/database");

async function main() {
  try {
    const [rows] = await sequelize.query(`
      SELECT
        COUNT(*) AS total_grades,
        COUNT(*) FILTER (
          WHERE "isLocked" = TRUE
        ) AS locked_grades,
        COUNT(*) FILTER (
          WHERE "letterGrade" IS NULL
        ) AS missing_letter_grades,
        COUNT(*) FILTER (
          WHERE "gradePoints" IS NULL
        ) AS missing_grade_points
      FROM "grades"
    `);

    console.table(rows);
  } catch (error) {
    console.error("Inspection failed:", error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();
