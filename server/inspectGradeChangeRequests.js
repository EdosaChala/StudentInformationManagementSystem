const sequelize = require("./config/database");

async function main() {
  try {
    const [rows] = await sequelize.query(`
      SELECT
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'grade_change_requests'
      ORDER BY ordinal_position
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
