
const { hashPassword } = require("./services/authService");
const { User } = require("./models");

async function createAdmin() {
  try {
    const email = "admin@sims.local";

    const existingUser = await User.findOne({
      where: { email },
    });

    if (existingUser) {
      console.log("Admin user already exists.");
      process.exit(0);
    }

    const hashedPassword = await hashPassword("AdminPassword123!");

    const admin = await User.create({
      firstName: "SIMS",
      lastName: "Administrator",
      email,
      password: hashedPassword,
      role: "ADMIN",
      isActive: true,
    });

    console.log("Admin user created successfully.");
    console.log({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });

    process.exit(0);
  } catch (error) {
    console.error("Failed to create admin:", error.message);
    process.exit(1);
  }
}

createAdmin();

