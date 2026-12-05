
const Student = require("../models/Student");
const Program = require("../models/Program");
const Curriculum = require("../models/Curriculum");
const Department = require("../models/Department");
const College = require("../models/College");
const User = require("../models/User");
const {
  getFreshmanProgression,
  validatePlacement,
} = require("../services/freshmanProgressionService");

/*
|--------------------------------------------------------------------------
| Helper
|--------------------------------------------------------------------------
*/

function clean(value) {
  if (value === undefined || value === null) {
    return null;
  }

  return String(value).trim();
}

/*
|--------------------------------------------------------------------------
| Build student academic response
|--------------------------------------------------------------------------
*/

async function buildStudentAcademicResponse(student) {
  if (!student) {
    return null;
  }

  let program = null;
  let curriculum = null;
  let department = null;
  let college = null;

  /*
  |--------------------------------------------------------------------------
  | Program
  |--------------------------------------------------------------------------
  */

  if (student.programId) {
    program = await Program.findByPk(
      student.programId
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Curriculum
  |--------------------------------------------------------------------------
  */

  if (student.curriculumId) {
    curriculum =
      await Curriculum.findByPk(
        student.curriculumId
      );
  }

  /*
  |--------------------------------------------------------------------------
  | Department
  |--------------------------------------------------------------------------
  */

  if (program?.departmentId) {
    department =
      await Department.findByPk(
        program.departmentId
      );
  } else if (student.userId) {
    const assignedUser = await User.findByPk(student.userId, { attributes: ["departmentId"] });
    if (assignedUser?.departmentId) {
      department = await Department.findByPk(assignedUser.departmentId);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | College
  |--------------------------------------------------------------------------
  */

  if (department?.collegeId) {
    college =
      await College.findByPk(
        department.collegeId
      );
  }

  const departmentProgram = student.departmentProgram || department?.program || null;

  return {
    student: {
      id: student.id,
      studentId: student.studentId,
      firstName: student.firstName,
      lastName: student.lastName,
      fullName:
        `${student.firstName} ${student.lastName}`.trim(),
      email: student.email,
      status: student.status,
      degreeLevel: student.degreeLevel || null,
      departmentProgram,
      enrollmentDate:
        student.enrollmentDate,
    },

    academic: {
      programId:
        student.programId || null,

      curriculumId:
        student.curriculumId || null,

      program: program
        ? {
            id: program.id,
            code: program.code,
            name: program.name,
            degreeLevel:
              program.degreeLevel,
            durationYears:
              program.durationYears,
            languageOfInstruction:
              program.languageOfInstruction,
            accreditationStatus:
              program.accreditationStatus,
            status: program.status,
            departmentId:
              program.departmentId,
          }
        : department?.program
          ? {
              id: null,
              code: null,
              name: department.program,
              degreeLevel: student.degreeLevel || null,
              durationYears: department.durationYears || null,
              departmentId: department.id,
            }
          : null,

      degreeLevel:
        program?.degreeLevel || student.degreeLevel || null,

      curriculum: curriculum
        ? {
            id: curriculum.id,
            name: curriculum.name,
            version:
              curriculum.version,
            effectiveYear:
              curriculum.effectiveYear,
            totalCredits:
              curriculum.totalCredits,
            minimumGraduationCredits:
              curriculum.minimumGraduationCredits,
            status:
              curriculum.status,
            programId:
              curriculum.programId,
          }
        : null,

      department: department
        ? {
            id: department.id,
            code: department.code,
            name: department.name,
            program: department.program || null,
            headName:
              department.headName,
            status:
              department.status,
            collegeId:
              department.collegeId,
          }
        : null,

      college: college
        ? {
            id: college.id,
            code: college.code,
            name: college.name,
            deanName:
              college.deanName,
            status:
              college.status,
          }
        : null,
    },
  };
}

/*
|--------------------------------------------------------------------------
| GET own academic placement
|--------------------------------------------------------------------------
|
| GET /api/student-academic/me
|
*/

async function getMyAcademicPlacement(
  req,
  res
) {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        message:
          "Authenticated user information is missing.",
      });
    }

    const student =
      await Student.findOne({
        where: {
          userId,
        },
      });

    if (!student) {
      return res.status(404).json({
        message:
          "Student profile was not found for the authenticated user.",
      });
    }

    const result =
      await buildStudentAcademicResponse(
        student
      );

    return res.json(result);
  } catch (error) {
    console.error(
      "Get my academic placement error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load your academic placement.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| GET student academic placement
|--------------------------------------------------------------------------
|
| GET /api/student-academic/student/:studentId
|
*/

async function getStudentAcademicPlacement(
  req,
  res
) {
  try {
    const studentId = Number(
      req.params.studentId
    );

    if (
      !Number.isInteger(studentId) ||
      studentId <= 0
    ) {
      return res.status(400).json({
        message:
          "A valid student ID is required.",
      });
    }

    const student =
      await Student.findByPk(
        studentId
      );

    if (!student) {
      return res.status(404).json({
        message:
          "Student was not found.",
      });
    }

    const result =
      await buildStudentAcademicResponse(
        student
      );

    return res.json(result);
  } catch (error) {
    console.error(
      "Get student academic placement error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load student academic placement.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| GET all students with academic placement
|--------------------------------------------------------------------------
|
| GET /api/student-academic
|
*/

async function getAllStudentAcademicPlacements(
  req,
  res
) {
  try {
    const students =
      await Student.findAll({
        order: [
          ["firstName", "ASC"],
          ["lastName", "ASC"],
        ],
      });

    const result = [];

    for (const student of students) {
      result.push(
        await buildStudentAcademicResponse(
          student
        )
      );
    }

    return res.json({
      count: result.length,
      students: result,
    });
  } catch (error) {
    console.error(
      "Get all student academic placements error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load student academic placements.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| GET programs
|--------------------------------------------------------------------------
|
| GET /api/student-academic/programs
|
*/

async function getAvailablePrograms(
  req,
  res
) {
  try {
    const programs =
      await Program.findAll({
        where: {
          status: "ACTIVE",
        },

        include: [
          {
            model: Department,
            as: "department",
            required: true,
            where: { status: "ACTIVE" },
            attributes: ["id", "code", "name", "collegeId"],
          },
        ],

        order: [
          ["name", "ASC"],
        ],
      });

    const placementPrograms = programs.filter((program) =>
      String(program.department?.code || "").toUpperCase() !== "GENERAL" &&
      String(program.department?.name || "").toLowerCase() !== "general department"
    );

    return res.json({
      count: placementPrograms.length,

      programs: placementPrograms.map(
        (program) => ({
          id: program.id,
          departmentId:
            program.departmentId,
          department: program.department,
          code: program.code,
          name: program.name,
          degreeLevel:
            program.degreeLevel,
          durationYears:
            program.durationYears,
          languageOfInstruction:
            program.languageOfInstruction,
          accreditationStatus:
            program.accreditationStatus,
          status: program.status,
        })
      ),
    });
  } catch (error) {
    console.error(
      "Get available programs error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load available programs.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| GET curricula for program
|--------------------------------------------------------------------------
|
| GET /api/student-academic/programs/:programId/curricula
|
*/

async function getProgramCurricula(
  req,
  res
) {
  try {
    const programId = Number(
      req.params.programId
    );

    if (
      !Number.isInteger(programId) ||
      programId <= 0
    ) {
      return res.status(400).json({
        message:
          "A valid program ID is required.",
      });
    }

    const program =
      await Program.findByPk(
        programId
      );

    if (!program) {
      return res.status(404).json({
        message:
          "Program was not found.",
      });
    }

    const curricula =
      await Curriculum.findAll({
        where: {
          programId,
        },

        order: [
          [
            "effectiveYear",
            "DESC",
          ],
          [
            "version",
            "DESC",
          ],
        ],
      });

    return res.json({
      program: {
        id: program.id,
        code: program.code,
        name: program.name,
      },

      count: curricula.length,

      curricula: curricula.map(
        (curriculum) => ({
          id: curriculum.id,
          programId:
            curriculum.programId,
          name: curriculum.name,
          version:
            curriculum.version,
          effectiveYear:
            curriculum.effectiveYear,
          totalCredits:
            curriculum.totalCredits,
          minimumGraduationCredits:
            curriculum.minimumGraduationCredits,
          status:
            curriculum.status,
        })
      ),
    });
  } catch (error) {
    console.error(
      "Get program curricula error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load program curricula.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| ASSIGN academic placement
|--------------------------------------------------------------------------
|
| PUT /api/student-academic/student/:studentId
|
| Body:
| {
|   "programId": 3,
|   "curriculumId": 3
| }
|
*/

async function assignStudentAcademicPlacement(
  req,
  res
) {
  try {
    const studentId = Number(
      req.params.studentId
    );

    const programId = Number(
      req.body.programId
    );

    const curriculumId = Number(
      req.body.curriculumId
    );

    /*
    |--------------------------------------------------------------------------
    | Validate IDs
    |--------------------------------------------------------------------------
    */

    if (
      !Number.isInteger(studentId) ||
      studentId <= 0
    ) {
      return res.status(400).json({
        message:
          "A valid student ID is required.",
      });
    }

    if (
      !Number.isInteger(programId) ||
      programId <= 0
    ) {
      return res.status(400).json({
        message:
          "A valid program ID is required.",
      });
    }

    if (
      !Number.isInteger(curriculumId) ||
      curriculumId <= 0
    ) {
      return res.status(400).json({
        message:
          "A valid curriculum ID is required.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Find student
    |--------------------------------------------------------------------------
    */

    const student =
      await Student.findByPk(
        studentId
      );

    if (!student) {
      return res.status(404).json({
        message:
          "Student was not found.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Student status
    |--------------------------------------------------------------------------
    */

    if (
      student.status ===
      "GRADUATED"
    ) {
      return res.status(400).json({
        message:
          "A graduated student cannot be assigned to a new academic placement.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Find program
    |--------------------------------------------------------------------------
    */

    const program =
      await Program.findByPk(
        programId
      );

    if (!program) {
      return res.status(404).json({
        message:
          "Selected program was not found.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Program must be active
    |--------------------------------------------------------------------------
    */

    if (
      program.status !==
      "ACTIVE"
    ) {
      return res.status(400).json({
        message:
          "Only an active program can be assigned to a student.",
      });
    }

    if (
      req.user?.role === "DEPARTMENT_HEAD" &&
      Number(req.user.departmentId) !== Number(program.departmentId)
    ) {
      return res.status(403).json({
        message: "Department Heads can only place students into programs in their own department.",
      });
    }

    const currentProgression = await getFreshmanProgression(student.id, { student });
    const needsFreshmanValidation = !student.programId ||
      Number(student.yearLevel) === 1 ||
      Boolean(currentProgression.allocationRunAt);
    if (needsFreshmanValidation) {
      try {
        await validatePlacement(student, programId);
      } catch (eligibilityError) {
        return res.status(400).json({
          message: eligibilityError.message || "Student is not eligible for freshman placement.",
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Find curriculum
    |--------------------------------------------------------------------------
    */

    const curriculum =
      await Curriculum.findByPk(
        curriculumId
      );

    if (!curriculum) {
      return res.status(404).json({
        message:
          "Selected curriculum was not found.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Curriculum must belong to program
    |--------------------------------------------------------------------------
    */

    if (
      Number(
        curriculum.programId
      ) !== programId
    ) {
      return res.status(400).json({
        message:
          "The selected curriculum does not belong to the selected program.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Curriculum status
    |--------------------------------------------------------------------------
    */

    if (
      curriculum.status !==
        "ACTIVE" &&
      curriculum.status !==
        "DRAFT"
    ) {
      return res.status(400).json({
        message:
          "Archived curriculum cannot be assigned to a student.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Update student
    |--------------------------------------------------------------------------
    */

    await student.update({
      programId,
      curriculumId,
      ...(needsFreshmanValidation
        ? { yearLevel: Math.max(2, Number(student.yearLevel) || 1) }
        : {}),
    });

    if (student.userId) {
      await User.update(
        { departmentId: program.departmentId },
        { where: { id: student.userId } }
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Return updated data
    |--------------------------------------------------------------------------
    */

    const updated =
      await buildStudentAcademicResponse(
        student
      );

    return res.json({
      message:
        "Student academic placement updated successfully.",

      data: updated,
    });
  } catch (error) {
    console.error(
      "Assign student academic placement error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update student academic placement.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| REMOVE academic placement
|--------------------------------------------------------------------------
|
| DELETE /api/student-academic/student/:studentId
|
*/

async function removeStudentAcademicPlacement(
  req,
  res
) {
  try {
    const studentId = Number(
      req.params.studentId
    );

    if (
      !Number.isInteger(studentId) ||
      studentId <= 0
    ) {
      return res.status(400).json({
        message:
          "A valid student ID is required.",
      });
    }

    const student =
      await Student.findByPk(
        studentId
      );

    if (!student) {
      return res.status(404).json({
        message:
          "Student was not found.",
      });
    }

    await student.update({
      programId: null,
      curriculumId: null,
    });

    return res.json({
      message:
        "Student academic placement removed successfully.",

      data: {
        studentId:
          student.id,
        programId:
          null,
        curriculumId:
          null,
      },
    });
  } catch (error) {
    console.error(
      "Remove student academic placement error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to remove student academic placement.",
    });
  }
}

module.exports = {
  getMyAcademicPlacement,
  getStudentAcademicPlacement,
  getAllStudentAcademicPlacements,
  getAvailablePrograms,
  getProgramCurricula,
  assignStudentAcademicPlacement,
  removeStudentAcademicPlacement,
};
