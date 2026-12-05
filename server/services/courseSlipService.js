const {
  Op,
} = require("sequelize");

const sequelize =
  require("../config/database");

const User =
  require("../models/User");

const College =
  require("../models/College");

const Student =
  require("../models/Student");

const Department =
  require("../models/Department");

const Program =
  require("../models/Program");

const Curriculum =
  require("../models/Curriculum");

const CurriculumCourse =
  require("../models/CurriculumCourse");

const Course =
  require("../models/Course");

const CourseSection =
  require("../models/CourseSection");

const AcademicTerm =
  require("../models/AcademicTerm");

const CourseSlipBatch =
  require("../models/CourseSlipBatch");

const CourseSlip =
  require("../models/CourseSlip");

const CourseSlipItem =
  require("../models/CourseSlipItem");

const SemesterRegistration =
  require("../models/SemesterRegistration");

const Notification =
  require("../models/Notification");
const {
  syncStudentCourseSlipEnrollments,
} = require("./courseSlipEnrollmentService");
const {
  validateStudentGpaForRegistration,
} = require("./gpaService");

/* =========================================================
   VALIDATION
========================================================= */

function parseYearLevel(value) {
  const yearLevel =
    Number(value);

  if (
    !Number.isInteger(
      yearLevel
    ) ||
    yearLevel < 1 ||
    yearLevel > 10
  ) {
    throw new Error(
      "Year of study must be between 1 and 10."
    );
  }

  return yearLevel;
}

function parseGeneralCreditHours(value) {
  const creditHours = Number(value);

  if (
    !Number.isInteger(creditHours) ||
    creditHours <= 0 ||
    creditHours > 100
  ) {
    throw new Error(
      "General credit hours must be a whole number between 1 and 100."
    );
  }

  return creditHours;
}

function allocateCoursesByCreditLimit(courses, generalCreditHours) {
  const selected = [];
  let totalCreditHours = 0;

  for (const curriculumCourse of courses) {
    const course = curriculumCourse.course;
    if (!course) continue;

    const courseCreditHours = Number(
      course.creditHours ?? course.credits ?? 0
    );

    if (courseCreditHours <= 0) continue;

    if (totalCreditHours + courseCreditHours > generalCreditHours) {
      break;
    }

    selected.push(curriculumCourse);
    totalCreditHours += courseCreditHours;

    if (totalCreditHours === generalCreditHours) {
      break;
    }
  }

  return { selected, totalCreditHours };
}

/* =========================================================
   CURRENT USER
========================================================= */

async function getUser(userId) {
  const user =
    await User.findByPk(
      userId,
      {
        attributes: [
          "id",
          "firstName",
          "lastName",
          "email",
          "role",
          "departmentId",
          "isActive",
        ],
      }
    );

  if (!user) {
    throw new Error(
      "Authenticated user not found."
    );
  }

  if (!user.isActive) {
    throw new Error(
      "Your account is inactive."
    );
  }

  return user;
}

/* =========================================================
   DEPARTMENT ACCESS
========================================================= */

function assertDepartmentHeadAccess(
  user
) {
  if (
    user.role ===
    "ADMIN"
  ) {
    return;
  }

  if (
    user.role ===
    "REGISTRAR"
  ) {
    return;
  }

  if (
    user.role !==
    "DEPARTMENT_HEAD"
  ) {
    throw new Error(
      "Only an administrator, registrar, or Department Head can manage course slips."
    );
  }

  if (!user.departmentId) {
    throw new Error(
      "Your account is not assigned to a department."
    );
  }
}

/* =========================================================
   LOAD ACADEMIC TERM
========================================================= */

async function getAcademicTerm(
  academicTermId,
  transaction
) {
  let term = null;

  if (academicTermId) {
    term =
      await AcademicTerm.findByPk(
        Number(
          academicTermId
        ),
        {
          transaction,
        }
      );
  } else {
    term =
      await AcademicTerm.findOne({
        where: {
          isCurrent: true,
        },

        transaction,
      });

    if (!term) {
      term =
        await AcademicTerm.findOne({
          where: {
            termStatus:
              "ACTIVE",
          },

          order: [
            [
              "academicYear",
              "DESC",
            ],
            [
              "semester",
              "DESC",
            ],
          ],

          transaction,
        });
    }
  }

  if (!term) {
    throw new Error(
      "Academic term not found."
    );
  }

  if (
    term.termStatus !==
    "ACTIVE"
  ) {
    throw new Error(
      "The selected academic term is not active."
    );
  }

  return term;
}

/* =========================================================
   LOAD DEPARTMENT
========================================================= */

async function getDepartment(
  departmentId,
  transaction
) {
  const department =
    await Department.findByPk(
      departmentId,
      {
        transaction,
      }
    );

  if (!department) {
    throw new Error(
      "Department not found."
    );
  }

  if (
    department.status &&
    department.status !==
      "ACTIVE"
  ) {
    throw new Error(
      "The selected department is inactive."
    );
  }

  return department;
}

/* =========================================================
   GET STUDENTS
========================================================= */

async function getDepartmentStudents(
  departmentId,
  yearLevel,
  academicTermId,
  transaction
) {
  const registrations = await SemesterRegistration.findAll({
    where: {
      academicTermId: Number(academicTermId),
      status: "REGISTERED",
    },
    attributes: ["studentId"],
    transaction,
  });

  const registeredStudentIds = [
    ...new Set(registrations.map((registration) => Number(registration.studentId))),
  ];

  if (registeredStudentIds.length === 0) {
    return [];
  }

  const department = await Department.findByPk(
    departmentId,
    {
      attributes: ["id", "code", "name"],
      transaction,
    }
  );

  const isGeneralDepartment =
    department?.code === "GENERAL" ||
    department?.name === "General Department";

  const students = await Student.findAll({
    where: {
      id: { [Op.in]: registeredStudentIds },
      status: "ACTIVE",
      yearLevel: isGeneralDepartment
        ? {
            [Op.or]: [yearLevel, null],
          }
        : yearLevel,
    },
    include: [
      {
        model: User,
        as: "user",
        attributes: [
          "id",
          "firstName",
          "lastName",
          "email",
          "departmentId",
          "isActive",
        ],
        required: false,
      },
      {
        model: Program,
        as: "program",
        include: [
          {
            model: Department,
            as: "department",
            attributes: ["id", "code", "name"],
            required: false,
          },
        ],
        required: false,
      },
      {
        model: Curriculum,
        as: "curriculum",
        required: false,
      },
    ],
    order: [
      ["firstName", "ASC"],
      ["lastName", "ASC"],
      ["studentId", "ASC"],
    ],
    transaction,
  });

  return students.filter((student) => {
    const userDepartmentId = student.user?.departmentId;
    const programDepartmentId = student.program?.departmentId;

    if (
      Number(userDepartmentId) === Number(departmentId) ||
      Number(programDepartmentId) === Number(departmentId)
    ) {
      return true;
    }

    // Approved freshmen temporarily have no program/curriculum and belong
    // to General Department until academic placement is completed.
    return (
      isGeneralDepartment &&
      !student.programId &&
      !student.curriculumId &&
      (!userDepartmentId || Number(userDepartmentId) === Number(departmentId))
    );
  });
}

/* =========================================================
   GET CURRICULUM COURSES
========================================================= */

async function getCurriculumCourses(
  curriculumIds,
  yearLevel,
  semester,
  departmentId,
  transaction
) {
  if (
    curriculumIds.length ===
    0
  ) {
    return [];
  }

  const sem = String(semester || "").trim().toUpperCase();
  const normalizedSemester =
    sem === "1" || sem === "SEMESTER_I" || sem === "SEMESTER 1"
      ? "I"
      : sem === "2" || sem === "SEMESTER_II" || sem === "SEMESTER 2"
      ? "II"
      : sem;

  return CurriculumCourse.findAll(
    {
      where: {
        curriculumId: {
          [Op.in]:
            curriculumIds,
        },

        yearLevel,

        semester: normalizedSemester,
      },

      include: [
        {
          model: Course,
          as: "course",

          where: {
            status: "ACTIVE",
          },

          required: true,
        },
      ],

      order: [
        [
          "sequenceNo",
          "ASC",
        ],

        [
          "id",
          "ASC",
        ],
      ],

      transaction,
    }
  );
}

/* =========================================================
   GROUP CURRICULUM COURSES
========================================================= */

function groupCoursesByCurriculum(
  curriculumCourses
) {
  const grouped =
    new Map();

  for (
    const curriculumCourse of
    curriculumCourses
  ) {
    const curriculumId =
      Number(
        curriculumCourse.curriculumId
      );

    if (
      !grouped.has(
        curriculumId
      )
    ) {
      grouped.set(
        curriculumId,
        []
      );
    }

    grouped
      .get(curriculumId)
      .push(
        curriculumCourse
      );
  }

  return grouped;
}

/* =========================================================
   GENERATE COURSE SLIP BATCH
========================================================= */

async function generateCourseSlipBatch({
  userId,
  departmentId,
  academicTermId,
  yearLevel,
  generalCreditHours,
  selectedCourseIds,
  notes,
}) {
  const transaction =
    await sequelize.transaction();

  try {
    const user =
      await getUser(
        userId
      );

    assertDepartmentHeadAccess(
      user
    );

    const finalDepartmentId =
      departmentId
        ? Number(
            departmentId
          )
        : Number(
            user.departmentId
          );

    if (
      user.role ===
      "DEPARTMENT_HEAD" &&
      Number(
        user.departmentId
      ) !==
        finalDepartmentId
    ) {
      throw new Error(
        "You can generate course slips only for your own department."
      );
    }

    if (
      !Number.isInteger(
        finalDepartmentId
      ) ||
      finalDepartmentId <=
        0
    ) {
      throw new Error(
        "A valid department is required."
      );
    }

    const finalYearLevel =
      parseYearLevel(
        yearLevel
      );

    const finalGeneralCreditHours =
      parseGeneralCreditHours(
        generalCreditHours
      );

    if (!Array.isArray(selectedCourseIds) || selectedCourseIds.length === 0) {
      throw new Error("At least one created course must be selected.");
    }

    const department =
      await getDepartment(
        finalDepartmentId,
        transaction
      );

    if (finalYearLevel > Number(department.durationYears || 4)) {
      throw new Error(
        `${department.name} offers up to Year ${department.durationYears || 4}; a Year ${finalYearLevel} course slip cannot be generated.`
      );
    }

    const academicTerm =
      await getAcademicTerm(
        academicTermId,
        transaction
      );

    const existingBatch = await CourseSlipBatch.findOne({
      where: {
        departmentId: finalDepartmentId,
        academicTermId: academicTerm.id,
        yearLevel: finalYearLevel,
        status: {
          [Op.ne]: "CANCELLED",
        },
      },
      transaction,
    });

    if (existingBatch) {
      throw new Error(
        `A course slip has already been created for Year ${finalYearLevel} in ${academicTerm.academicYear} Semester ${academicTerm.semester}.`
      );
    }

    const allStudents =
      await getDepartmentStudents(
        finalDepartmentId,
        finalYearLevel,
        academicTerm.id,
        transaction
      );

    if (
      allStudents.length ===
      0
    ) {
      throw new Error(
        `No active Year ${finalYearLevel} students registered for ${academicTerm.academicYear} Semester ${academicTerm.semester} were found in ${department.name}.`
      );
    }

    const students = [];
    const skippedStudents = [];
    for (const student of allStudents) {
      try {
        await validateStudentGpaForRegistration(
          student,
          academicTerm,
          transaction
        );
        students.push(student);
      } catch (error) {
        if (!error.statusCode) throw error;
        skippedStudents.push({
          studentId: student.studentId,
          fullName: `${student.firstName || ""} ${student.lastName || ""}`.trim(),
          reason: error.message,
        });
      }
    }

    if (students.length === 0) {
      const firstReason = skippedStudents[0]?.reason;
      throw new Error(
        `No students are eligible for this course-slip batch. ${skippedStudents.length} student(s) were excluded.${firstReason ? ` Example: ${firstReason}` : ""}`
      );
    }

    // Resolve curriculumId for any students missing it using their program
    for (const student of students) {
      if (!student.curriculumId && student.programId) {
        const activeCurriculum = await Curriculum.findOne({
          where: {
            programId: student.programId,
            status: "ACTIVE",
          },
          transaction,
        });

        if (activeCurriculum) {
          student.curriculumId = activeCurriculum.id;
        }
      }
    }

    const normalizedSelectedCourseIds = Array.isArray(selectedCourseIds)
      ? [...new Set(selectedCourseIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
      : [];

    let curriculumCourses;
    let groupedCourses;

    if (normalizedSelectedCourseIds.length > 0) {
      const selectedCourses = await Course.findAll({
        where: {
          id: { [Op.in]: normalizedSelectedCourseIds },
          departmentId: finalDepartmentId,
          status: "ACTIVE",
        },
        order: [["courseCode", "ASC"]],
        transaction,
      });

      if (selectedCourses.length !== normalizedSelectedCourseIds.length) {
        throw new Error(
          "One or more selected courses do not belong to your department or are inactive."
        );
      }

      curriculumCourses = selectedCourses.map((course, index) => ({
        curriculumId: 0,
        sequenceNo: index + 1,
        course,
      }));

      groupedCourses = new Map();
      for (const student of students) {
        groupedCourses.set(
          Number(student.curriculumId || 0),
          curriculumCourses
        );
      }
    } else {
      const curriculumIds = [
        ...new Set(
          students
            .map((student) => student.curriculumId)
            .filter(Boolean)
            .map(Number)
        ),
      ];

      curriculumCourses = await getCurriculumCourses(
        curriculumIds,
        finalYearLevel,
        academicTerm.semester,
        finalDepartmentId,
        transaction
      );

      groupedCourses = groupCoursesByCurriculum(curriculumCourses);
    }

    if (curriculumCourses.length === 0) {
      throw new Error(
        `No active curriculum courses found for Year ${finalYearLevel}, Semester ${academicTerm.semester} in ${department.name}. Please ensure curriculum courses are defined for this cohort before generating slips.`
      );
    }

    const allocatedCoursesByCurriculum = new Map();
    for (const [curriculumId, courses] of groupedCourses.entries()) {
      const allocation = allocateCoursesByCreditLimit(
        courses,
        finalGeneralCreditHours
      );

      if (allocation.totalCreditHours === 0) {
        throw new Error(
          `No courses with credit hours were found for curriculum ${curriculumId}.`
        );
      }

      if (allocation.totalCreditHours !== finalGeneralCreditHours) {
        throw new Error(
          `The curriculum ${curriculumId} cannot reach exactly ${finalGeneralCreditHours} credit hours using its ordered courses. Adjust the general credit hours or curriculum courses.`
        );
      }

      allocatedCoursesByCurriculum.set(
        curriculumId,
        allocation.selected
      );
    }

    const batch =
      await CourseSlipBatch.create(
        {
          departmentId:
            finalDepartmentId,

          academicTermId:
            academicTerm.id,

          yearLevel:
            finalYearLevel,

          generalCreditHours:
            finalGeneralCreditHours,

          generatedBy:
            user.id,

          status:
            "GENERATED",

          studentCount:
            students.length,

          totalCourseCount:
            curriculumCourses.length,

          generatedAt:
            new Date(),

          notes:
            notes || null,
        },

        {
          transaction,
        }
      );

    const slipRows =
      students.map(
        (student) => ({
          batchId:
            batch.id,

          studentId:
            student.id,

          status:
            "GENERATED",

          generatedAt:
            new Date(),
        })
      );

    const slips =
      await CourseSlip.bulkCreate(
        slipRows,
        {
          transaction,

          returning:
            true,
        }
      );

    const studentById =
      new Map(
        students.map(
          (student) => [
            Number(
              student.id
            ),
            student,
          ]
        )
      );

    const itemRows =
      [];

    let totalGeneratedItems =
      0;

    for (
      const slip of slips
    ) {
      const student =
        studentById.get(
          Number(
            slip.studentId
          )
        );

      const courses =
        allocatedCoursesByCurriculum.get(
          Number(
            student?.curriculumId
          )
        ) || [];

      courses.forEach(
        (
          curriculumCourse,
          index
        ) => {
          const course =
            curriculumCourse.course;

          if (!course) {
            return;
          }

          itemRows.push({
            courseSlipId:
              slip.id,

            courseId:
              course.id,

            sequenceNo:
              curriculumCourse.sequenceNo ??
              index + 1,

            courseCode:
              course.courseCode,

            courseName:
              course.courseName,

            creditHours:
              Number(
                course.creditHours ??
                  course.credits ??
                  0
              ),

            lectureHours:
              Number(
                course.lectureHours ??
                  0
              ),

            labHours:
              Number(
                course.labHours ??
                  0
              ),

            tutorialHours:
              Number(
                course.tutorialHours ??
                  0
              ),

            hsHours:
              Number(
                course.hsHours ??
                  0
              ),

            category:
              course.category ||
              curriculumCourse.courseCategory ||
              null,

            option:
              course.option ||
              null,

            remark:
              course.remark ||
              curriculumCourse.notes ||
              null,
          });

          totalGeneratedItems +=
            1;
        }
      );
    }

    if (
      itemRows.length > 0
    ) {
      await CourseSlipItem.bulkCreate(
        itemRows,
        {
          transaction,
        }
      );
    }

    for (const student of students) {
      await syncStudentCourseSlipEnrollments(
        student.id,
        transaction
      );
    }

    batch.studentCount =
      slips.length;

    batch.totalCourseCount =
      totalGeneratedItems;

    await batch.save({
      transaction,
    });

    await transaction.commit();

    return {
      batch: await getCourseSlipBatch(batch.id, user),
      skippedStudents,
    };
  } catch (error) {
    if (
      transaction &&
      !transaction.finished
    ) {
      await transaction.rollback();
    }

    throw error;
  }
}

/* =========================================================
   SEND COURSE SLIP BATCH
========================================================= */

async function sendCourseSlipBatch(
  batchId,
  userId
) {
  const transaction =
    await sequelize.transaction();

  try {
    const user =
      await getUser(
        userId
      );

    assertDepartmentHeadAccess(
      user
    );

    const batch =
      await CourseSlipBatch.findByPk(
        batchId,
        {
          include: [
            {
              model: Department,
              as: "department",
            },

            {
              model: AcademicTerm,
              as: "academicTerm",
            },

            {
              model: CourseSlip,
              as: "slips",

              include: [
                {
                  model: Student,
                  as: "student",

                  include: [
                    {
                      model: User,
                      as: "user",

                      attributes: [
                        "id",
                        "firstName",
                        "lastName",
                        "email",
                      ],

                      required: false,
                    },
                  ],
                },
              ],
            },
          ],

          transaction,
        }
      );

    if (!batch) {
      throw new Error(
        "Course slip batch not found."
      );
    }

    if (
      user.role ===
      "DEPARTMENT_HEAD" &&
      Number(
        batch.departmentId
      ) !==
        Number(
          user.departmentId
        )
    ) {
      throw new Error(
        "You can send only course-slip batches belonging to your department."
      );
    }

    if (
      batch.status ===
      "CANCELLED"
    ) {
      throw new Error(
        "A cancelled course-slip batch cannot be sent."
      );
    }

    if (
      batch.status ===
      "SENT"
    ) {
      await transaction.commit();

      return {
        alreadySent: true,

        batch,
      };
    }

    const now =
      new Date();

    let sentCount = 0;
    let skippedCount = 0;

    const notificationRows =
      [];

    for (
      const slip of batch.slips
    ) {
      const student =
        slip.student;

      const studentUser =
        student?.user;

      if (
        !studentUser ||
        !studentUser.id
      ) {
        skippedCount +=
          1;

        continue;
      }

      slip.status =
        "SENT";

      slip.sentAt =
        now;

      await slip.save({
        transaction,
      });

      notificationRows.push({
        userId:
          studentUser.id,

        type:
          "COURSE_SLIP",

        title:
          "Course Slip Available",

        message:
          `Your course slip for Year ${batch.yearLevel}, Semester ${batch.academicTerm.semester}, Academic Year ${batch.academicTerm.academicYear} is now available.`,

        link:
          `/course-slips/${slip.id}`,

        metadata: {
          courseSlipId:
            slip.id,

          batchId:
            batch.id,

          academicTermId:
            batch.academicTermId,

          yearLevel:
            batch.yearLevel,
        },

        isRead:
          false,
      });

      sentCount +=
        1;
    }

    if (
      notificationRows.length >
      0
    ) {
      await Notification.bulkCreate(
        notificationRows,
        {
          transaction,
        }
      );
    }

    batch.status =
      "SENT";

    batch.sentAt =
      now;

    await batch.save({
      transaction,
    });

    await transaction.commit();

    return {
      alreadySent:
        false,

      batch,

      sentCount,

      skippedCount,
    };
  } catch (error) {
    if (
      transaction &&
      !transaction.finished
    ) {
      await transaction.rollback();
    }

    throw error;
  }
}

/* =========================================================
   GET BATCH
========================================================= */

async function getCourseSlipBatch(
  batchId,
  user
) {
  const batch =
    await CourseSlipBatch.findByPk(
      batchId,
      {
        include: [
          {
            model: Department,
            as: "department",

            include: [
              {
                model: College,
                as: "college",
                required: false,
              },
            ],
          },

          {
            model: AcademicTerm,
            as: "academicTerm",
          },

          {
            model: User,
            as: "generator",

            attributes: [
              "id",
              "firstName",
              "lastName",
              "email",
            ],
          },

          {
            model: CourseSlip,
            as: "slips",

            include: [
              {
                model: Student,
                as: "student",

                include: [
                  {
                    model: User,
                    as: "user",

                    attributes: [
                      "id",
                      "firstName",
                      "lastName",
                      "email",
                    ],

                    required: false,
                  },

                  {
                    model: Program,
                    as: "program",

                    required: false,
                  },

                  {
                    model: Curriculum,
                    as: "curriculum",

                    required: false,
                  },
                ],
              },

              {
                model: CourseSlipItem,
                as: "items",

                order: [
                  [
                    "sequenceNo",
                    "ASC",
                  ],
                ],
              },
            ],
          },
        ],
      }
    );

  if (!batch) {
    throw new Error(
      "Course slip batch not found."
    );
  }

  if (
    user.role ===
    "DEPARTMENT_HEAD" &&
    Number(
      batch.departmentId
    ) !==
      Number(
        user.departmentId
      )
  ) {
    throw new Error(
      "You do not have access to this course-slip batch."
    );
  }

  return batch;
}

/* =========================================================
   GET BATCHES
========================================================= */

async function listCourseSlipBatches(
  user
) {
  const where = {};

  if (
    user.role ===
    "DEPARTMENT_HEAD"
  ) {
    if (
      !user.departmentId
    ) {
      throw new Error(
        "Your account is not assigned to a department."
      );
    }

    where.departmentId =
      Number(
        user.departmentId
      );
  }

  return CourseSlipBatch.findAll({
    where,

    include: [
      {
        model: Department,
        as: "department",

        include: [
          {
            model: College,
            as: "college",
            required: false,
          },
        ],
      },

      {
        model: AcademicTerm,
        as: "academicTerm",
      },

      {
        model: User,
        as: "generator",

        attributes: [
          "id",
          "firstName",
          "lastName",
          "email",
        ],
      },
    ],

    order: [
      [
        "generatedAt",
        "DESC",
      ],
    ],
  });
}

/* =========================================================
   GET STUDENT SLIPS
========================================================= */

async function getStudentSlips(
  userId
) {
  const student =
    await Student.findOne({
      where: {
        userId,
      },

      attributes: [
        "id",
        "studentId",
        "firstName",
        "lastName",
        "email",
        "yearLevel",
        "programId",
        "curriculumId",
      ],
    });

  if (!student) {
    throw new Error(
      "Student profile not found."
    );
  }

  await syncStudentCourseSlipEnrollments(student.id);

  return CourseSlip.findAll({
    where: {
      studentId:
        student.id,
    },

    include: [
      {
        model: CourseSlipBatch,
        as: "batch",

        include: [
          {
            model: Department,
            as: "department",

            include: [
              {
                model: College,
                as: "college",
                required: false,
              },
            ],
          },

          {
            model: AcademicTerm,
            as: "academicTerm",
          },
        ],
      },

      {
        model: CourseSlipItem,
        as: "items",
        include: [{
          model: Course,
          as: "course",
          attributes: ["id", "facultyId"],
          required: false,
          include: [
            {
              model: User,
              as: "faculty",
              attributes: ["id", "firstName", "lastName"],
              required: false,
            },
            {
              model: CourseSection,
              as: "sections",
              attributes: ["id", "academicTermId", "facultyId", "sectionCode"],
              required: false,
              include: [{
                model: User,
                as: "faculty",
                attributes: ["id", "firstName", "lastName"],
                required: false,
              }],
            },
          ],
        }],
      },
    ],

    order: [
      [
        {
          model:
            CourseSlipBatch,
          as:
            "batch",
        },

        "generatedAt",
        "DESC",
      ],
    ],
  });
}

/* =========================================================
   GET STUDENT SLIP BY ID
========================================================= */

async function getStudentSlipById(
  slipId,
  userId,
  markViewed = true
) {
  const student =
    await Student.findOne({
      where: {
        userId,
      },

      attributes: [
        "id",
      ],
    });

  if (!student) {
    throw new Error(
      "Student profile not found."
    );
  }

  const slip =
    await CourseSlip.findOne({
      where: {
        id: slipId,

        studentId:
          student.id,
      },

      include: [
        {
          model: CourseSlipBatch,
          as: "batch",

          include: [
            {
              model: Department,
              as: "department",

              include: [
                {
                  model: College,
                  as: "college",
                  required: false,
                },
              ],
            },

            {
              model: AcademicTerm,
              as: "academicTerm",
            },

            {
              model: User,
              as: "generator",

              attributes: [
                "id",
                "firstName",
                "lastName",
                "email",
              ],
            },
          ],
        },

        {
          model: Student,
          as: "student",

          include: [
            {
              model: User,
              as: "user",

              attributes: [
                "id",
                "firstName",
                "lastName",
                "email",
              ],

              required: false,
            },

            {
              model: Program,
              as: "program",

              required: false,
            },

            {
              model: Curriculum,
              as: "curriculum",

              required: false,
            },
          ],
        },

        {
          model: CourseSlipItem,
          as: "items",
        },
      ],
    });

  if (!slip) {
    throw new Error(
      "Course slip not found."
    );
  }

  if (
    markViewed &&
    slip.status ===
      "SENT"
  ) {
    slip.status =
      "VIEWED";

    slip.viewedAt =
      new Date();

    await slip.save();
  }

  return slip;
}

/* =========================================================
   MARK DOWNLOADED
========================================================= */

async function markDownloaded(
  slipId,
  userId
) {
  const slip =
    await getStudentSlipById(
      slipId,
      userId,
      false
    );

  slip.status =
    "DOWNLOADED";

  slip.downloadedAt =
    new Date();

  await slip.save();

  return slip;
}

/* =========================================================
   GET COURSE SLIP BY ID (STAFF OR STUDENT)
========================================================= */

async function getCourseSlipByIdForUser(
  slipId,
  user
) {
  let where = {
    id: Number(slipId),
  };

  if (user.role === "STUDENT") {
    const student =
      await Student.findOne({
        where: {
          userId: user.id,
        },
        attributes: ["id"],
      });

    if (!student) {
      throw new Error(
        "Student profile not found."
      );
    }

    where.studentId =
      student.id;
  }

  const slip =
    await CourseSlip.findOne({
      where,

      include: [
        {
          model: CourseSlipBatch,
          as: "batch",

          include: [
            {
              model: Department,
              as: "department",

              include: [
                {
                  model: College,
                  as: "college",
                  required: false,
                },
              ],
            },

            {
              model: AcademicTerm,
              as: "academicTerm",
            },

            {
              model: User,
              as: "generator",

              attributes: [
                "id",
                "firstName",
                "lastName",
                "email",
              ],
            },
          ],
        },

        {
          model: Student,
          as: "student",

          include: [
            {
              model: User,
              as: "user",

              attributes: [
                "id",
                "firstName",
                "lastName",
                "email",
              ],

              required: false,
            },

            {
              model: Program,
              as: "program",

              required: false,
            },

            {
              model: Curriculum,
              as: "curriculum",

              required: false,
            },
          ],
        },

        {
          model: CourseSlipItem,
          as: "items",
        },
      ],
    });

  if (!slip) {
    throw new Error(
      "Course slip not found."
    );
  }

  if (
    user.role ===
      "DEPARTMENT_HEAD" &&
    Number(
      slip.batch?.departmentId
    ) !==
      Number(
        user.departmentId
      )
  ) {
    throw new Error(
      "You do not have access to course slips from other departments."
    );
  }

  return slip;
}

module.exports = {
  generateCourseSlipBatch,
  sendCourseSlipBatch,
  getCourseSlipBatch,
  listCourseSlipBatches,
  getStudentSlips,
  getStudentSlipById,
  getCourseSlipByIdForUser,
  markDownloaded,
};
