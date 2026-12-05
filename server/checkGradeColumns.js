const sequelize = require("./config/database");

async function main() {
  try {
    const [rows] = await sequelize.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'grades'
        AND column_name IN (
          'isLocked',
          'lockedAt',
          'lockedBy',
          'gradeStatus',
          'letterGrade',
          'gradePoints'
        )
      ORDER BY ordinal_position
    `);

    console.table(rows);
  } catch (error) {
    console.error("Database query failed:", error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();
