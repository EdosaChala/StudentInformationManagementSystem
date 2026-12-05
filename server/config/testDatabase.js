const sequelize = require("./database");

async function testDatabaseConnection() {
  try {
    await sequelize.authenticate();

    console.log("PostgreSQL connection successful.");
    console.log("Database: sims_db");
    console.log("Host: 127.0.0.1");
    console.log("Port: 5432");

    await sequelize.close();
  } catch (error) {
    console.error("PostgreSQL connection failed.");
    console.error(error.message);

    process.exitCode = 1;
  }
}

testDatabaseConnection();