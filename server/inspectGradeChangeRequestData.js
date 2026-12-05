const sequelize = require("./config/database");

async function main() {
  try {
    const [rows] = await sequelize.query(`
      SELECT
        "id",
        "gradeId",
        "enrollmentId",
        "requestedBy",
        "originalLetterGrade",
        "originalGradePoints",
        "requestedLetterGrade",
        "requestedGradePoints",
        "reason",
        "status",
        "reviewedBy",
        "reviewerNote",
        "reviewedAt",
        "createdAt"
      FROM "grade_change_requests"
      ORDER BY "id"
    `);

    console.table(rows);
    console.log("Total change requests:", rows.length);
  } catch (error) {
    console.error("Inspection failed:", error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();
