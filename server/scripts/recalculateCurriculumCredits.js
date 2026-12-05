
const { Op } = require("sequelize");

const sequelize = require("../config/database");

const {
  Curriculum,
  CurriculumCourse,
  Course,
} = require("../models");

async function recalculateCurriculumCredits() {
  const transaction =
    await sequelize.transaction();

  try {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " SIMS Curriculum Credit Recalculation"
    );
    console.log(
      "========================================"
    );

    /*
    |--------------------------------------------------------------------------
    | Get all curricula
    |--------------------------------------------------------------------------
    */

    const curricula =
      await Curriculum.findAll({
        order: [
          ["id", "ASC"],
        ],
        transaction,
      });

    if (curricula.length === 0) {
      console.log(
        "No curricula found."
      );

      await transaction.commit();

      return;
    }

    /*
    |--------------------------------------------------------------------------
    | Process each curriculum
    |--------------------------------------------------------------------------
    */

    for (const curriculum of curricula) {
      const curriculumCourses =
        await CurriculumCourse.findAll({
          where: {
            curriculumId:
              curriculum.id,
          },
          transaction,
        });

      /*
      |--------------------------------------------------------------------------
      | No courses
      |--------------------------------------------------------------------------
      */

      if (
        curriculumCourses.length ===
        0
      ) {
        await curriculum.update(
          {
            totalCredits: 0,
          },
          {
            transaction,
          }
        );

        console.log(
          `Curriculum [${curriculum.id}] ${curriculum.name} -> 0.00 credits`
        );

        continue;
      }

      /*
      |--------------------------------------------------------------------------
      | Collect course IDs
      |--------------------------------------------------------------------------
      */

      const courseIds =
        curriculumCourses
          .map(
            (item) =>
              Number(
                item.courseId
              )
          )
          .filter(
            (id) =>
              Number.isInteger(id) &&
              id > 0
          );

      /*
      |--------------------------------------------------------------------------
      | Load courses directly
      |--------------------------------------------------------------------------
      |
      | No Sequelize include is used because Course associations
      | have aliases elsewhere in the project.
      |
      */

      const courses =
        await Course.findAll({
          where: {
            id: {
              [Op.in]:
                courseIds,
            },
          },
          transaction,
        });

      /*
      |--------------------------------------------------------------------------
      | Build credit map
      |--------------------------------------------------------------------------
      */

      const creditsMap =
        new Map();

      for (const course of courses) {
        const credits =
          Number(
            course.credits
          ) || 0;

        creditsMap.set(
          Number(course.id),
          credits
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Calculate total
      |--------------------------------------------------------------------------
      */

      let totalCredits = 0;

      for (
        const curriculumCourse of
          curriculumCourses
      ) {
        const credits =
          creditsMap.get(
            Number(
              curriculumCourse.courseId
            )
          ) || 0;

        totalCredits += credits;
      }

      /*
      |--------------------------------------------------------------------------
      | Update curriculum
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

      console.log(
        `Curriculum [${curriculum.id}] ${curriculum.name} -> ${totalCredits.toFixed(2)} credits`
      );

      /*
      |--------------------------------------------------------------------------
      | Show included courses
      |--------------------------------------------------------------------------
      */

      for (
        const curriculumCourse of
          curriculumCourses
      ) {
        const course =
          courses.find(
            (item) =>
              Number(
                item.id
              ) ===
              Number(
                curriculumCourse.courseId
              )
          );

        if (course) {
          console.log(
            `  ${course.courseCode} - ${course.courseName}: ${Number(course.credits || 0).toFixed(2)} credits`
          );
        } else {
          console.log(
            `  Course ID ${curriculumCourse.courseId}: course not found`
          );
        }
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Commit
    |--------------------------------------------------------------------------
    */

    await transaction.commit();

    console.log("");
    console.log(
      "Curriculum credit recalculation completed successfully."
    );

    console.log("");
    console.log(
      "========================================"
    );
  } catch (error) {
    await transaction.rollback();

    console.error("");
    console.error(
      "Curriculum credit recalculation failed."
    );

    console.error(
      error
    );

    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

recalculateCurriculumCredits();
