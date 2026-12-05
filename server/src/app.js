require("dotenv").config();

const express = require("express");
const cors = require("cors");
const facultyRoutes = require("./routes/facultyRoutes");
const { sequelize } = require("./models");

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL,
}));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/faculty", facultyRoutes);

app.use((err, req, res, next) => {
  console.error(err);

  res.status(500).json({
    message: "An unexpected server error occurred.",
  });
});

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await sequelize.authenticate();

    // Use migrations in production; do not use sync({ alter: true })
    // as a production migration strategy.
    if (process.env.NODE_ENV !== "production") {
      await sequelize.sync();
    }

    app.listen(PORT, () => {
      console.log(`SIMS API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start SIMS API:", error);
    process.exit(1);
  }
}

start();