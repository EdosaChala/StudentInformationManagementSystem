
const sequelize =
  require("../config/database");

const {
  Course,
  AcademicTerm,
  CourseSection,
  Enrollment,
} = require("../models");

async function seedCourseSection() {
  try {
    console.log(
      "Connecting to SIMS database..."
    );

    await sequelize.authenticate();

    console.log(
      "Database connection successful."
    );

    const term =
      await AcademicTerm.findOne({
        where: {
          isCurrent: true,
        },
      });

    if (!term) {
      throw new Error(
        "No current academic term exists."
      );
    }

    const course =
      await Course.findOne({
        where: {
          courseCode:
            "SE101",
        },
      });

    if (!course) {
      throw new Error(
        "SE101 course was not found."
      );
    }

    const [
      section,
      created,
    ] =
      await CourseSection.findOrCreate({
        where: {
          courseId:
            course.id,

          academicTermId:
            term.id,

          sectionCode:
            "A",
        },

        defaults: {
          courseId:
            course.id,

          academicTermId:
            term.id,

          sectionCode:
            "A",

          facultyId:
            course.facultyId ||
            null,

          capacity:
            Number(
              course.maxEnrollment
            ) || 50,

          room:
            "Lab 1",

          dayOfWeek:
            "MONDAY",

          startTime:
            "08:00",

          endTime:
            "10:00",

          status:
            term.registrationStatus ===
            "OPEN"
              ? "OPEN"
              : "DRAFT",

          notes:
            "Initial course section for SIMS development.",
        },
      });

    /*
    |--------------------------------------------------------------------------
    | Backfill existing legacy enrollments for SE101
    |--------------------------------------------------------------------------
    */

    await Enrollment.update(
      {
        courseSectionId:
          section.id,
      },

      {
        where: {
          courseId:
            course.id,

          year:
            term.academicYear,

          semester:
            term.semester,

          courseSectionId:
            null,
        },
      }
    );

    console.log("");

    console.log(
      created
        ? "SE101-A section created."
        : "SE101-A section already existed."
    );

    console.log(
      `Course: ${course.courseCode}`
    );

    console.log(
      `Academic Term: ${term.academicYear} Semester ${term.semester}`
    );

    console.log(
      `Section: ${section.sectionCode}`
    );

    console.log(
      `Capacity: ${section.capacity}`
    );

    console.log(
      `Status: ${section.status}`
    );

    console.log(
      "Existing compatible SE101 enrollments were linked to this section."
    );

    console.log(
      "Course section seed completed successfully."
    );

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "Course section seed failed:"
    );

    console.error(error);

    try {
      await sequelize.close();
    } catch {}

    process.exit(1);
  }
}

seedCourseSection();

