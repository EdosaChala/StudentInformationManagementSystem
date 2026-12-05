
const { Op } = require("sequelize");

const sequelize = require("../config/database");

const {
  College,
  Department,
  Program,
  Curriculum,
  CurriculumCourse,
  Course,
} = require("../models");

async function seedAcademicStructure() {
  const transaction =
    await sequelize.transaction();

  try {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " SIMS Academic Structure Seed"
    );
    console.log(
      "========================================"
    );

    /*
    |--------------------------------------------------------------------------
    | 1. College
    |--------------------------------------------------------------------------
    */

    const [college] =
      await College.findOrCreate({
        where: {
          code: "CCI",
        },

        defaults: {
          code: "CCI",
          name:
            "College of Computing and Informatics",
          deanName:
            "College Dean",
          officeLocation:
            "Main Campus",
          phone: "",
          email: "",
          description:
            "College responsible for computing, software engineering, information technology and related academic programs.",
          status: "ACTIVE",
        },

        transaction,
      });

    console.log(
      `College: ${college.code} - ${college.name}`
    );

    /*
    |--------------------------------------------------------------------------
    | 2. Department
    |--------------------------------------------------------------------------
    */

    const [department] =
      await Department.findOrCreate({
        where: {
          collegeId: college.id,
          code: "SE",
        },

        defaults: {
          collegeId:
            college.id,

          code: "SE",

          name:
            "Department of Software Engineering",

          headName:
            "Department Head",

          officeLocation:
            "Software Engineering Department",

          phone: "",

          email: "",

          description:
            "Department responsible for software engineering education and academic programs.",

          status:
            "ACTIVE",
        },

        transaction,
      });

    console.log(
      `Department: ${department.code} - ${department.name}`
    );

    /*
    |--------------------------------------------------------------------------
    | 3. Program
    |--------------------------------------------------------------------------
    */

    const [program] =
      await Program.findOrCreate({
        where: {
          code: "BSE",
        },

        defaults: {
          departmentId:
            department.id,

          code: "BSE",

          name:
            "Bachelor of Science in Software Engineering",

          degreeLevel:
            "BACHELOR",

          durationYears:
            4,

          languageOfInstruction:
            "English",

          description:
            "Undergraduate program in software engineering.",

          accreditationStatus:
            "PENDING",

          status:
            "ACTIVE",
        },

        transaction,
      });

    /*
    |--------------------------------------------------------------------------
    | Ensure existing program belongs to the department
    |--------------------------------------------------------------------------
    */

    if (
      program.departmentId !==
      department.id
    ) {
      await program.update(
        {
          departmentId:
            department.id,
        },
        {
          transaction,
        }
      );
    }

    console.log(
      `Program: ${program.code} - ${program.name}`
    );

    /*
    |--------------------------------------------------------------------------
    | 4. Curriculum
    |--------------------------------------------------------------------------
    */

    const [curriculum] =
      await Curriculum.findOrCreate({
        where: {
          programId:
            program.id,

          version: "1.0",
        },

        defaults: {
          programId:
            program.id,

          name:
            "Software Engineering Undergraduate Curriculum",

          version:
            "1.0",

          effectiveYear:
            2026,

          totalCredits:
            0,

          minimumGraduationCredits:
            120,

          description:
            "Initial curriculum for the Bachelor of Science in Software Engineering program.",

          status:
            "ACTIVE",
        },

        transaction,
      });

    console.log(
      `Curriculum: ${curriculum.name} (${curriculum.version})`
    );

    /*
    |--------------------------------------------------------------------------
    | Ensure curriculum has correct program
    |--------------------------------------------------------------------------
    */

    if (
      curriculum.programId !==
      program.id
    ) {
      await curriculum.update(
        {
          programId:
            program.id,
        },
        {
          transaction,
        }
      );
    }

    /*
    |--------------------------------------------------------------------------
    | 5. Get existing courses
    |--------------------------------------------------------------------------
    */

    const courses =
      await Course.findAll({
        order: [
          ["id", "ASC"],
        ],

        transaction,
      });

    console.log(
      `Existing courses found: ${courses.length}`
    );

    /*
    |--------------------------------------------------------------------------
    | 6. Add courses to curriculum
    |--------------------------------------------------------------------------
    */

    let sequenceNo = 1;

    for (const course of courses) {
      const courseCode =
        course.courseCode ||
        course.code ||
        "";

      const courseName =
        course.courseName ||
        course.title ||
        course.name ||
        "Course";

      let yearLevel =
        Number(
          course.yearLevel
        ) || 1;

      let semester =
        course.semester === "II"
          ? "II"
          : "I";

      if (
        yearLevel < 1 ||
        yearLevel > 10
      ) {
        yearLevel = 1;
      }

      /*
      |--------------------------------------------------------------------------
      | Find existing curriculum-course link
      |--------------------------------------------------------------------------
      */

      const existing =
        await CurriculumCourse.findOne({
          where: {
            curriculumId:
              curriculum.id,

            courseId:
              course.id,
          },

          transaction,
        });

      if (existing) {
        console.log(
          `  Exists: ${courseCode} - ${courseName}`
        );

        sequenceNo += 1;

        continue;
      }

      /*
      |--------------------------------------------------------------------------
      | Create curriculum-course link
      |--------------------------------------------------------------------------
      */

      await CurriculumCourse.create(
        {
          curriculumId:
            curriculum.id,

          courseId:
            course.id,

          yearLevel,

          semester,

          courseCategory:
            courseCode === "SE101"
              ? "CORE"
              : "SUPPORTING",

          isRequired:
            true,

          sequenceNo,

          notes:
            `Seeded from existing course ${courseCode} - ${courseName}`,
        },
        {
          transaction,
        }
      );

      console.log(
        `  Added: ${courseCode} - ${courseName}`
      );

      sequenceNo += 1;
    }

    /*
    |--------------------------------------------------------------------------
    | 7. Recalculate curriculum credits
    |--------------------------------------------------------------------------
    |
    | We intentionally do NOT use Sequelize include here.
    | This avoids the Course association alias problem.
    |
    */

    const curriculumItems =
      await CurriculumCourse.findAll({
        where: {
          curriculumId:
            curriculum.id,
        },

        transaction,
      });

    const courseIds =
      curriculumItems
        .map(
          (item) =>
            item.courseId
        )
        .filter(Boolean);

    let totalCredits = 0;

    if (courseIds.length > 0) {
      const courseRows =
        await Course.findAll({
          where: {
            id: {
              [Op.in]:
                courseIds,
            },
          },

          transaction,
        });

      const creditsByCourse =
        new Map();

      for (const course of courseRows) {
        creditsByCourse.set(
          course.id,
          Number(
            course.credits || 0
          )
        );
      }

      for (const item of curriculumItems) {
        totalCredits +=
          creditsByCourse.get(
            item.courseId
          ) || 0;
      }
    }

    /*
    |--------------------------------------------------------------------------
    | 8. Update curriculum total credits
    |--------------------------------------------------------------------------
    */

    await curriculum.update(
      {
        totalCredits,
      },
      {
        transaction,
      }
    );

    /*
    |--------------------------------------------------------------------------
    | 9. Commit transaction
    |--------------------------------------------------------------------------
    */

    await transaction.commit();

    console.log("");
    console.log(
      "Academic structure seeded successfully."
    );

    console.log("");
    console.log(
      "Hierarchy:"
    );

    console.log(
      `College      : ${college.name}`
    );

    console.log(
      `Department   : ${department.name}`
    );

    console.log(
      `Program      : ${program.name}`
    );

    console.log(
      `Curriculum   : ${curriculum.name}`
    );

    console.log(
      `Total Courses: ${curriculumItems.length}`
    );

    console.log(
      `Total Credits: ${totalCredits}`
    );

    console.log("");
    console.log(
      "========================================"
    );
  } catch (error) {
    await transaction.rollback();

    console.error("");
    console.error(
      "Academic structure seed failed."
    );

    console.error(
      error
    );

    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedAcademicStructure();
