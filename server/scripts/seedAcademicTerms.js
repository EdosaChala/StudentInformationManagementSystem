
const {
  Op,
} = require("sequelize");

const sequelize =
  require("../config/database");

const AcademicTerm =
  require("../models/AcademicTerm");

async function seedAcademicTerms() {
  try {
    console.log(
      "Connecting to SIMS database..."
    );

    await sequelize.authenticate();

    console.log(
      "Database connection successful."
    );

    /*
    |--------------------------------------------------------------------------
    | Make sure the table exists
    |--------------------------------------------------------------------------
    */

    await AcademicTerm.sync();

    /*
    |--------------------------------------------------------------------------
    | Current Academic Term
    |--------------------------------------------------------------------------
    */

    const [
      currentTerm,
      currentCreated,
    ] = await AcademicTerm.findOrCreate({
      where: {
        academicYear: 2026,
        semester: "I",
      },

      defaults: {
        academicYear: 2026,
        semester: "I",

        startDate: "2026-09-15",

        endDate: "2027-02-15",

        registrationStart:
          "2026-09-15",

        registrationEnd:
          "2026-10-15",

        termStatus: "ACTIVE",

        registrationStatus:
          "OPEN",

        isCurrent: true,

        notes:
          "Current academic term.",
      },
    });

    /*
    |--------------------------------------------------------------------------
    | Make current term ACTIVE
    |--------------------------------------------------------------------------
    */

    currentTerm.termStatus =
      "ACTIVE";

    currentTerm.registrationStatus =
      "OPEN";

    currentTerm.isCurrent =
      true;

    await currentTerm.save();

    /*
    |--------------------------------------------------------------------------
    | Make all other terms non-current
    |--------------------------------------------------------------------------
    */

    await AcademicTerm.update(
      {
        isCurrent: false,
      },
      {
        where: {
          id: {
            [Op.ne]:
              currentTerm.id,
          },
        },
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Future Academic Term
    |--------------------------------------------------------------------------
    */

    const [
      nextTerm,
      nextCreated,
    ] = await AcademicTerm.findOrCreate({
      where: {
        academicYear: 2026,
        semester: "II",
      },

      defaults: {
        academicYear: 2026,
        semester: "II",

        startDate: "2027-02-20",

        endDate: "2027-07-15",

        registrationStart:
          "2027-02-01",

        registrationEnd:
          "2027-02-20",

        termStatus:
          "UPCOMING",

        registrationStatus:
          "NOT_OPEN",

        isCurrent: false,

        notes:
          "Second semester academic term.",
      },
    });

    /*
    |--------------------------------------------------------------------------
    | Make sure future term is not current
    |--------------------------------------------------------------------------
    */

    nextTerm.isCurrent =
      false;

    await nextTerm.save();

    /*
    |--------------------------------------------------------------------------
    | Output
    |--------------------------------------------------------------------------
    */

    console.log(
      currentCreated
        ? "2026 Semester I created."
        : "2026 Semester I already existed."
    );

    console.log(
      nextCreated
        ? "2026 Semester II created."
        : "2026 Semester II already existed."
    );

    console.log("");
    console.log(
      "Current Academic Term:"
    );

    console.log(
      `Academic Year: ${currentTerm.academicYear}`
    );

    console.log(
      `Semester: ${currentTerm.semester}`
    );

    console.log(
      `Term Status: ${currentTerm.termStatus}`
    );

    console.log(
      `Registration Status: ${currentTerm.registrationStatus}`
    );

    console.log(
      `Current: ${currentTerm.isCurrent}`
    );

    console.log("");
    console.log(
      "Academic term seed completed successfully."
    );

    await sequelize.close();

    console.log(
      "Database connection closed."
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "Failed to seed academic terms:"
    );

    console.error(
      error
    );

    try {
      await sequelize.close();
    } catch {}

    process.exit(1);
  }
}

seedAcademicTerms();
