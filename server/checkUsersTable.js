const sequelize = require("./config/database");

async function checkUsersTable() {
  try {
    const [rows] = await sequelize.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'users' ORDER BY ordinal_position"
    );

    console.table(rows);
  } catch (error) {
    console.error(error);
  } finally {
    await sequelize.close();
  }
}

checkUsersTable();
