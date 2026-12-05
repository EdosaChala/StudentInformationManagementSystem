
const sequelize = require("../config/database");

const Student = require("../models/Student");
const Program = require("../models/Program");
const Curriculum = require("../models/Curriculum");
const Department = require("../models/Department");
const College = require("../models/College");

async function assignStudentAcademicPlacement() {
  const transaction =
    await sequelize.transaction();

  try {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " SIMS Student Academic Placement"
    );
    console.log(
      "========================================"
    );

    /*
    |--------------------------------------------------------------------------
    | Configuration
    |--------------------------------------------------------------------------
    */

    const studentNumber =
      "MAU1400609";

    const programCode =
      "BSE";

    const curriculumVersion =
      "1.0";

    /*
    |--------------------------------------------------------------------------
    | Find student
    |--------------------------------------------------------------------------
    */

    const student =
      await Student.findOne({
        where: {
          studentId:
            studentNumber,
        },
        transaction,
      });

    if (!student) {
      throw new Error(
        `Student ${studentNumber} was not found.`
      );
    }

    console.log("");
    console.log(
      `Student: ${student.studentId} - ${student.firstName} ${student.lastName}`
    );

    /*
    |--------------------------------------------------------------------------
    | Find program
    |--------------------------------------------------------------------------
    */

    const program =
      await Program.findOne({
        where: {
          code: programCode,
        },
        transaction,
      });

    if (!program) {
      throw new Error(
        `Program ${programCode} was not found.`
      );
    }

    if (
      program.status !==
      "ACTIVE"
    ) {
      throw new Error(
        `Program ${program.code} is not active.`
      );
    }

    console.log(
      `Program: ${program.code} - ${program.name}`
    );

    /*
    |--------------------------------------------------------------------------
    | Find curriculum
    |--------------------------------------------------------------------------
    */

    const curriculum =
      await Curriculum.findOne({
        where: {
          programId:
            program.id,

          version:
            curriculumVersion,
        },

        transaction,
      });

    if (!curriculum) {
      throw new Error(
        `Curriculum version ${curriculumVersion} was not found for program ${program.code}.`
      );
    }

    if (
      curriculum.status !==
        "ACTIVE" &&
      curriculum.status !==
        "DRAFT"
    ) {
      throw new Error(
        `Curriculum ${curriculum.name} is archived and cannot be assigned.`
      );
    }

    console.log(
      `Curriculum: ${curriculum.name} (${curriculum.version})`
    );

    /*
    |--------------------------------------------------------------------------
    | Verify department
    |--------------------------------------------------------------------------
    */

    const department =
      await Department.findByPk(
        program.departmentId,
        {
          transaction,
        }
      );

    if (!department) {
      throw new Error(
        "The program's department was not found."
      );
    }

    console.log(
      `Department: ${department.code} - ${department.name}`
    );

    /*
    |--------------------------------------------------------------------------
    | Verify college
    |--------------------------------------------------------------------------
    */

    const college =
      await College.findByPk(
        department.collegeId,
        {
          transaction,
        }
      );

    if (!college) {
      throw new Error(
        "The department's college was not found."
      );
    }

    console.log(
      `College: ${college.code} - ${college.name}`
    );

    /*
    |--------------------------------------------------------------------------
    | Assign student
    |--------------------------------------------------------------------------
    */

    await student.update(
      {
        programId:
          program.id,

        curriculumId:
          curriculum.id,
      },
      {
        transaction,
      }
    );

    console.log("");
    console.log(
      "Student academic placement assigned."
    );

    /*
    |--------------------------------------------------------------------------
    | Verify within the same transaction
    |--------------------------------------------------------------------------
    */

    const verifyStudent =
      await Student.findByPk(
        student.id,
        {
          transaction,
        }
      );

    if (!verifyStudent) {
      throw new Error(
        "Student verification failed."
      );
    }

    if (
      Number(
        verifyStudent.programId
      ) !==
      Number(program.id)
    ) {
      throw new Error(
        "Student program assignment verification failed."
      );
    }

    if (
      Number(
        verifyStudent.curriculumId
      ) !==
      Number(curriculum.id)
    ) {
      throw new Error(
        "Student curriculum assignment verification failed."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Commit
    |--------------------------------------------------------------------------
    */

    await transaction.commit();

    console.log("");
    console.log(
      "========================================"
    );

    console.log(
      "PLACEMENT COMPLETE"
    );

    console.log(
      `Student ID : ${student.studentId}`
    );

    console.log(
      `College    : ${college.code}`
    );

    console.log(
      `Department : ${department.code}`
    );

    console.log(
      `Program    : ${program.code}`
    );

    console.log(
      `Curriculum : ${curriculum.name} (${curriculum.version})`
    );

    console.log(
      `Program ID : ${program.id}`
    );

    console.log(
      `Curriculum ID: ${curriculum.id}`
    );

    console.log(
      "========================================"
    );

    console.log("");
  } catch (error) {
    await transaction.rollback();

    console.error("");
    console.error(
      "Student academic placement failed."
    );

    console.error(
      error.message
    );

    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

assignStudentAcademicPlacement();
