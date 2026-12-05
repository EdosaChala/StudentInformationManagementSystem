const sequelize = require("./config/database");

async function main() {
  try {
    const [rows] = await sequelize.query(`
      SELECT
        column_name,
        data_type,
        is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'grades'
      ORDER BY ordinal_position
    `);

    console.table(rows);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();
