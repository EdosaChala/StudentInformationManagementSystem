const sequelize = require("./config/database");

async function main() {
  try {
    const [rows] = await sequelize.query(`
      SELECT
        id,
        "enrollmentId",
        "letterGrade",
        "gradePoints",
        "gradeStatus",
        "isLocked",
        "lockedAt",
        "lockedBy",
        "reviewedBy",
        "dateAwarded"
      FROM "grades"
      ORDER BY id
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
