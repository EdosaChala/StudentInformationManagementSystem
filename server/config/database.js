const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(
  process.env.DB_NAME || "sims_db",
  process.env.DB_USER || "postgres",
  process.env.DB_PASSWORD || "12345",
  {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 5432,
    dialect: "postgres",
    logging: false,
    dialectOptions: {
      connectTimeout:
        Number(process.env.DB_CONNECT_TIMEOUT_MS) || 10000,
    },
    pool: {
      max: Number(process.env.DB_POOL_MAX) || 10,
      min: 0,
      acquire:
        Number(process.env.DB_POOL_ACQUIRE_TIMEOUT_MS) || 30000,
      idle:
        Number(process.env.DB_POOL_IDLE_TIMEOUT_MS) || 10000,
      evict: 1000,
    },
    retry: {
      max: 1,
    },
  }
);

module.exports = sequelize;
