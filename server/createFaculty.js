
const { hashPassword } = require("./services/authService");
const { User } = require("./models");

async function createFaculty() {
  try {
    const email = "faculty@sims.local";

    const existingUser = await User.findOne({
      where: { email },
    });

    if (existingUser) {
      console.log("Faculty user already exists.");
      process.exit(0);
    }

    const hashedPassword = await hashPassword(
      "FacultyPassword123!"
    );

    const faculty = await User.create({
      firstName: "Abebe",
      lastName: "Faculty",
      email,
      password: hashedPassword,
      role: "LECTURE",
      isActive: true,
    });

    console.log("Faculty user created successfully.");

    console.log({
      id: faculty.id,
      email: faculty.email,
      role: faculty.role,
    });

    process.exit(0);
  } catch (error) {
    console.error(
      "Failed to create faculty:",
      error.message
    );

    process.exit(1);
  }
}

createFaculty();
