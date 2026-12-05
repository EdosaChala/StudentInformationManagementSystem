const sequelize = require("./config/database");

async function check() {
  try {
    const [rows] = await sequelize.query(`
      SELECT
        indexname,
        indexdef
      FROM pg_indexes
      WHERE tablename = 'freshman_eligibilities'
      ORDER BY indexname
    `);

    console.table(rows);
  } catch (error) {
    console.error(error);
  } finally {
    await sequelize.close();
  }
}

check();
