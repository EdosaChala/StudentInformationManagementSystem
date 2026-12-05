const {
  Op
} = require("sequelize");

const {
  User,
  Student
} = require("../models");

const sequelize =
  User.sequelize;

/* =========================================================
   GENERATE STUDENT ID
========================================================= */

async function generateStudentId(transaction) {
  const year =
    new Date().getFullYear();

  const prefix =
    `MAU${year}`;

  const students =
    await Student.findAll({
      attributes: ["studentId"],
      where: {
        studentId: {
          [Op.like]: `${prefix}%`
        }
      },
      order: [
        ["id", "DESC"]
      ],
      transaction
    });

  let highestNumber = 0;

  for (const student of students) {
    const currentId =
      String(
        student.studentId || ""
      );

    const match =
      currentId.match(
        new RegExp(
          `^${prefix}(\\d+)$`
        )
      );

    if (match) {
      const number =
        Number(match[1]);

      if (
        Number.isInteger(number) &&
        number > highestNumber
      ) {
        highestNumber = number;
      }
    }
  }

  let nextNumber =
    highestNumber + 1;

  while (true) {
    const candidate =
      `${prefix}${String(nextNumber).padStart(4, "0")}`;

    const exists =
      await Student.findOne({
        where: {
          studentId: candidate
        },
        transaction
      });

    if (!exists) {
      return candidate;
    }

    nextNumber += 1;
  }
}

/* =========================================================
   MAIN
========================================================= */

async function main() {
  const transaction =
    await sequelize.transaction();

  try {
    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " REPAIR UNLINKED STUDENT USERS"
    );
    console.log(
      "========================================"
    );

    const studentUsers =
      await User.findAll({
        where: {
          role: "STUDENT",
          isActive: true
        },
        order: [
          ["id", "ASC"]
        ],
        transaction
      });

    let created = 0;
    let alreadyLinked = 0;

    for (const user of studentUsers) {
      const existingStudent =
        await Student.findOne({
          where: {
            userId: user.id
          },
          transaction
        });

      if (existingStudent) {
        alreadyLinked += 1;

        console.log(
          `✅ User #${user.id} already linked to Student #${existingStudent.id} (${existingStudent.studentId})`
        );

        continue;
      }

      const generatedStudentId =
        await generateStudentId(
          transaction
        );

      const enrollmentDate =
        new Date()
          .toISOString()
          .slice(0, 10);

      const student =
        await Student.create(
          {
            userId:
              user.id,

            studentId:
              generatedStudentId,

            firstName:
              user.firstName,

            lastName:
              user.lastName,

            email:
              user.email,

            enrollmentDate,

            status:
              "ACTIVE",

            programId:
              null,

            curriculumId:
              null
          },
          {
            transaction
          }
        );

      created += 1;

      console.log(
        `✅ Created Student #${student.id} for User #${user.id} (${user.email}) → ${student.studentId}`
      );
    }

    await transaction.commit();

    console.log("");
    console.log(
      "========================================"
    );
    console.log(
      " REPAIR COMPLETE"
    );
    console.log(
      "========================================"
    );

    console.log(
      `Student users checked : ${studentUsers.length}`
    );

    console.log(
      `Profiles already linked: ${alreadyLinked}`
    );

    console.log(
      `Profiles created      : ${created}`
    );

    console.log(
      "========================================"
    );
  } catch (error) {
    if (
      !transaction.finished
    ) {
      await transaction.rollback();
    }

    console.error("");
    console.error(
      "❌ REPAIR FAILED"
    );
    console.error(
      error
    );

    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();