
const {
  College,
  Department,
  Program,
  Curriculum,
  CurriculumCourse,
  Course,
} = require("../models");
const { normalizeEthiopianContactPhone } = require("../utils/ethiopianValidation");

/*
|--------------------------------------------------------------------------
| Helper Functions
|--------------------------------------------------------------------------
*/

function getId(value) {
  const id = Number(value);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    return null;
  }

  return id;
}

function clean(value) {
  return String(value ?? "").trim();
}

function isValidStatus(
  value,
  allowedValues
) {
  return allowedValues.includes(value);
}

async function getProgramYearLimit(programId) {
  const program = await Program.findByPk(programId);
  if (!program) return 10;
  const department = await Department.findByPk(program.departmentId);
  return Math.min(
    Number(program.durationYears || department?.durationYears || 10),
    Number(department?.durationYears || program.durationYears || 10)
  );
}

/*
|--------------------------------------------------------------------------
| GET COMPLETE ACADEMIC STRUCTURE
|--------------------------------------------------------------------------
*/

async function getAcademicStructure(
  req,
  res
) {
  try {
    const colleges =
      await College.findAll({
        order: [
          ["name", "ASC"],
        ],
      });

    const result = [];

    for (const college of colleges) {
      const departments =
        await Department.findAll({
          where: {
            collegeId:
              college.id,
          },

          order: [
            ["name", "ASC"],
          ],
        });

      const departmentResult = [];

      for (const department of departments) {
        const programs =
          await Program.findAll({
            where: {
              departmentId:
                department.id,
            },

            order: [
              ["name", "ASC"],
            ],
          });

        const programResult = [];

        for (const program of programs) {
          const curricula =
            await Curriculum.findAll({
              where: {
                programId:
                  program.id,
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

          programResult.push({
            ...program.toJSON(),

            curricula,
          });
        }

        departmentResult.push({
          ...department.toJSON(),

          programs:
            programResult,
        });
      }

      result.push({
        ...college.toJSON(),

        departments:
          departmentResult,
      });
    }

    return res.json({
      colleges:
        result,

      count:
        result.length,
    });
  } catch (error) {
    console.error(
      "GET ACADEMIC STRUCTURE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve academic structure.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| COLLEGE
|--------------------------------------------------------------------------
*/

/*
 * GET COLLEGES
 */

async function getColleges(
  req,
  res
) {
  try {
    const colleges =
      await College.findAll({
        order: [
          ["name", "ASC"],
        ],
      });

    return res.json({
      colleges,
      count:
        colleges.length,
    });
  } catch (error) {
    console.error(
      "GET COLLEGES ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve colleges.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * CREATE COLLEGE
 */

async function createCollege(
  req,
  res
) {
  try {
    const normalizedOfficePhone = normalizeEthiopianContactPhone(req.body.phone);
    if (clean(req.body.phone) && !normalizedOfficePhone) {
      return res.status(400).json({ message: "Enter a valid Ethiopian mobile or office landline number." });
    }

    const code =
      clean(req.body.code)
        .toUpperCase();

    const name =
      clean(req.body.name);

    if (!code) {
      return res.status(400).json({
        message:
          "College code is required.",
      });
    }

    if (!name) {
      return res.status(400).json({
        message:
          "College name is required.",
      });
    }

    const existing =
      await College.findOne({
        where: {
          code,
        },
      });

    if (existing) {
      return res.status(409).json({
        message:
          "A college with this code already exists.",
      });
    }

    const status =
      req.body.status ||
      "ACTIVE";

    if (
      !isValidStatus(
        status,
        [
          "ACTIVE",
          "INACTIVE",
        ]
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid college status.",
      });
    }

    const college =
      await College.create({
        code,

        name,

        description:
          clean(
            req.body.description
          ) || null,

        deanName:
          clean(
            req.body.deanName
          ) || null,

        officeLocation:
          clean(
            req.body.officeLocation
          ) || null,

        phone:
          normalizedOfficePhone || null,

        email:
          clean(
            req.body.email
          ) || null,

        status,
      });

    return res.status(201).json({
      message:
        "College created successfully.",

      college,
    });
  } catch (error) {
    console.error(
      "CREATE COLLEGE ERROR:",
      error
    );

    if (
      error.name ===
      "SequelizeUniqueConstraintError"
    ) {
      return res.status(409).json({
        message:
          "A college with this code already exists.",
      });
    }

    return res.status(500).json({
      message:
        "Failed to create college.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * UPDATE COLLEGE
 */

async function updateCollege(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid college ID.",
      });
    }

    const college =
      await College.findByPk(id);

    if (!college) {
      return res.status(404).json({
        message:
          "College not found.",
      });
    }

    const normalizedOfficePhone = req.body.phone === undefined
      ? college.phone
      : normalizeEthiopianContactPhone(req.body.phone);
    if (req.body.phone !== undefined && clean(req.body.phone) && !normalizedOfficePhone) {
      return res.status(400).json({ message: "Enter a valid Ethiopian mobile or office landline number." });
    }

    const code =
      req.body.code === undefined
        ? college.code
        : clean(
            req.body.code
          ).toUpperCase();

    const name =
      req.body.name === undefined
        ? college.name
        : clean(
            req.body.name
          );

    if (!code || !name) {
      return res.status(400).json({
        message:
          "College code and name are required.",
      });
    }

    const status =
      req.body.status === undefined
        ? college.status
        : req.body.status;

    if (
      !isValidStatus(
        status,
        [
          "ACTIVE",
          "INACTIVE",
        ]
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid college status.",
      });
    }

    const duplicate =
      await College.findOne({
        where: {
          code,
        },
      });

    if (
      duplicate &&
      duplicate.id !== id
    ) {
      return res.status(409).json({
        message:
          "Another college already uses this code.",
      });
    }

    await college.update({
      code,
      name,

      description:
        req.body.description ===
        undefined
          ? college.description
          : clean(
              req.body.description
            ) || null,

      deanName:
        req.body.deanName ===
        undefined
          ? college.deanName
          : clean(
              req.body.deanName
            ) || null,

      officeLocation:
        req.body.officeLocation ===
        undefined
          ? college.officeLocation
          : clean(
              req.body.officeLocation
            ) || null,

      phone:
        normalizedOfficePhone || null,

      email:
        req.body.email ===
        undefined
          ? college.email
          : clean(
              req.body.email
            ) || null,

      status,
    });

    return res.json({
      message:
        "College updated successfully.",

      college,
    });
  } catch (error) {
    console.error(
      "UPDATE COLLEGE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update college.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * DELETE COLLEGE
 */

async function deleteCollege(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid college ID.",
      });
    }

    const college =
      await College.findByPk(id);

    if (!college) {
      return res.status(404).json({
        message:
          "College not found.",
      });
    }

    const departmentCount =
      await Department.count({
        where: {
          collegeId: id,
        },
      });

    if (departmentCount > 0) {
      return res.status(400).json({
        message:
          "This college cannot be deleted because it contains departments.",
      });
    }

    await college.destroy();

    return res.json({
      message:
        "College deleted successfully.",
    });
  } catch (error) {
    console.error(
      "DELETE COLLEGE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete college.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| DEPARTMENT
|--------------------------------------------------------------------------
*/

/*
 * GET DEPARTMENTS
 */

async function getDepartments(
  req,
  res
) {
  try {
    const where = {};

    if (
      req.query.collegeId
    ) {
      const collegeId =
        getId(
          req.query.collegeId
        );

      if (!collegeId) {
        return res.status(400).json({
          message:
            "Invalid college ID.",
        });
      }

      where.collegeId =
        collegeId;
    }

    const departments =
      await Department.findAll({
        where,

        order: [
          ["name", "ASC"],
        ],
      });

    return res.json({
      departments,

      count:
        departments.length,
    });
  } catch (error) {
    console.error(
      "GET DEPARTMENTS ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve departments.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * CREATE DEPARTMENT
 */

async function createDepartment(
  req,
  res
) {
  try {
    const normalizedOfficePhone = normalizeEthiopianContactPhone(req.body.phone);
    if (clean(req.body.phone) && !normalizedOfficePhone) {
      return res.status(400).json({ message: "Enter a valid Ethiopian mobile or office landline number." });
    }

    const collegeId =
      getId(
        req.body.collegeId
      );

    const code =
      clean(req.body.code)
        .toUpperCase();

    const name =
      clean(req.body.name);
    const program = clean(req.body.program) || null;

    const durationYears = req.body.durationYears === undefined
      ? 4
      : Number(req.body.durationYears);

    if (!collegeId) {
      return res.status(400).json({
        message:
          "Valid collegeId is required.",
      });
    }

    if (!code) {
      return res.status(400).json({
        message:
          "Department code is required.",
      });
    }

    if (!name) {
      return res.status(400).json({
        message:
          "Department name is required.",
      });
    }

    if (!Number.isInteger(durationYears) || durationYears < 1 || durationYears > 10) {
      return res.status(400).json({ message: "Department duration must be a whole number from 1 to 10 years." });
    }

    const college =
      await College.findByPk(
        collegeId
      );

    if (!college) {
      return res.status(404).json({
        message:
          "College not found.",
      });
    }

    const existing =
      await Department.findOne({
        where: {
          collegeId,
          code,
        },
      });

    if (existing) {
      return res.status(409).json({
        message:
          "This department code already exists in the selected college.",
      });
    }

    const status =
      req.body.status ||
      "ACTIVE";

    if (
      !isValidStatus(
        status,
        [
          "ACTIVE",
          "INACTIVE",
        ]
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid department status.",
      });
    }

    const department =
      await Department.create({
        collegeId,

        code,

        name,

        program,

        durationYears,

        description:
          clean(
            req.body.description
          ) || null,

        headName: null,

        officeLocation:
          clean(
            req.body.officeLocation
          ) || null,

        phone:
          normalizedOfficePhone || null,

        email:
          clean(
            req.body.email
          ) || null,

        status,
      });

    return res.status(201).json({
      message:
        "Department created successfully.",

      department,
    });
  } catch (error) {
    console.error(
      "CREATE DEPARTMENT ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to create department.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * UPDATE DEPARTMENT
 */

async function updateDepartment(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid department ID.",
      });
    }

    const department =
      await Department.findByPk(id);

    if (!department) {
      return res.status(404).json({
        message:
          "Department not found.",
      });
    }

    const normalizedOfficePhone = req.body.phone === undefined
      ? department.phone
      : normalizeEthiopianContactPhone(req.body.phone);
    if (req.body.phone !== undefined && clean(req.body.phone) && !normalizedOfficePhone) {
      return res.status(400).json({ message: "Enter a valid Ethiopian mobile or office landline number." });
    }

    const collegeId =
      req.body.collegeId ===
      undefined
        ? department.collegeId
        : getId(
            req.body.collegeId
          );

    const code =
      req.body.code === undefined
        ? department.code
        : clean(
            req.body.code
          ).toUpperCase();

    const name =
      req.body.name === undefined
        ? department.name
        : clean(
            req.body.name
          );

    const program = req.body.program === undefined
      ? department.program
      : clean(req.body.program) || null;
    const durationYears = req.body.durationYears === undefined
      ? Number(department.durationYears || 4)
      : Number(req.body.durationYears);

    if (!collegeId) {
      return res.status(400).json({
        message:
          "Valid collegeId is required.",
      });
    }

    if (!code || !name) {
      return res.status(400).json({
        message:
          "Department code and name are required.",
      });
    }

    if (!Number.isInteger(durationYears) || durationYears < 1 || durationYears > 10) {
      return res.status(400).json({ message: "Department duration must be a whole number from 1 to 10 years." });
    }
    const longerProgram = await Program.findOne({
      where: { departmentId: department.id },
      order: [["durationYears", "DESC"]],
    });
    if (longerProgram && Number(longerProgram.durationYears) > durationYears) {
      return res.status(409).json({
        message: `Cannot reduce this department to ${durationYears} years while program ${longerProgram.code} is ${longerProgram.durationYears} years long. Shorten that program first.`,
      });
    }

    const college =
      await College.findByPk(
        collegeId
      );

    if (!college) {
      return res.status(404).json({
        message:
          "College not found.",
      });
    }

    const duplicate =
      await Department.findOne({
        where: {
          collegeId,
          code,
        },
      });

    if (
      duplicate &&
      duplicate.id !== id
    ) {
      return res.status(409).json({
        message:
          "Another department already uses this code in the selected college.",
      });
    }

    const status =
      req.body.status === undefined
        ? department.status
        : req.body.status;

    if (
      !isValidStatus(
        status,
        [
          "ACTIVE",
          "INACTIVE",
        ]
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid department status.",
      });
    }

    await department.update({
      collegeId,
      code,
      name,

      program,
      durationYears,

      description:
        req.body.description ===
        undefined
          ? department.description
          : clean(
              req.body.description
            ) || null,


      officeLocation:
        req.body.officeLocation ===
        undefined
          ? department.officeLocation
          : clean(
              req.body.officeLocation
            ) || null,

      phone:
        normalizedOfficePhone || null,

      email:
        req.body.email ===
        undefined
          ? department.email
          : clean(
              req.body.email
            ) || null,

      status,
    });

    return res.json({
      message:
        "Department updated successfully.",

      department,
    });
  } catch (error) {
    console.error(
      "UPDATE DEPARTMENT ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update department.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * DELETE DEPARTMENT
 */

async function deleteDepartment(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid department ID.",
      });
    }

    const department =
      await Department.findByPk(id);

    if (!department) {
      return res.status(404).json({
        message:
          "Department not found.",
      });
    }

    const programCount =
      await Program.count({
        where: {
          departmentId: id,
        },
      });

    if (programCount > 0) {
      return res.status(400).json({
        message:
          "This department cannot be deleted because it contains programs.",
      });
    }

    await department.destroy();

    return res.json({
      message:
        "Department deleted successfully.",
    });
  } catch (error) {
    console.error(
      "DELETE DEPARTMENT ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete department.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| PROGRAM
|--------------------------------------------------------------------------
*/

/*
 * GET PROGRAMS
 */

async function getPrograms(
  req,
  res
) {
  try {
    const where = {};

    if (
      req.query.departmentId
    ) {
      const departmentId =
        getId(
          req.query.departmentId
        );

      if (!departmentId) {
        return res.status(400).json({
          message:
            "Invalid department ID.",
        });
      }

      where.departmentId =
        departmentId;
    }

    const programs =
      await Program.findAll({
        where,

        order: [
          ["name", "ASC"],
        ],
      });

    return res.json({
      programs,

      count:
        programs.length,
    });
  } catch (error) {
    console.error(
      "GET PROGRAMS ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve programs.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * CREATE PROGRAM
 */

async function createProgram(
  req,
  res
) {
  try {
    const departmentId =
      getId(
        req.body.departmentId
      );

    const code =
      clean(req.body.code)
        .toUpperCase();

    const name =
      clean(req.body.name);

    if (!departmentId) {
      return res.status(400).json({
        message:
          "Valid departmentId is required.",
      });
    }

    if (!code || !name) {
      return res.status(400).json({
        message:
          "Program code and name are required.",
      });
    }

    const department =
      await Department.findByPk(
        departmentId
      );

    if (!department) {
      return res.status(404).json({
        message:
          "Department not found.",
      });
    }

    const existing =
      await Program.findOne({
        where: {
          code,
        },
      });

    if (existing) {
      return res.status(409).json({
        message:
          "A program with this code already exists.",
      });
    }

    const degreeLevel =
      req.body.degreeLevel ||
      "BACHELOR";

    if (
      ![
        "DIPLOMA",
        "BACHELOR",
        "MASTER",
        "PHD",
      ].includes(degreeLevel)
    ) {
      return res.status(400).json({
        message:
          "Invalid degree level.",
      });
    }

    const durationYears =
      req.body.durationYears ===
      undefined
        ? Number(department.durationYears || 4)
        : Number(
            req.body.durationYears
          );

    if (
      !Number.isInteger(
        durationYears
      ) ||
      durationYears < 1 ||
      durationYears > 10
    ) {
      return res.status(400).json({
        message:
          "Duration must be between 1 and 10 years.",
      });
    }

    if (durationYears > Number(department.durationYears || 4)) {
      return res.status(400).json({
        message: `Program duration cannot exceed this department's ${department.durationYears}-year limit.`,
      });
    }

    const accreditationStatus =
      req.body
        .accreditationStatus ||
      "PENDING";

    if (
      ![
        "ACCREDITED",
        "PENDING",
        "NOT_ACCREDITED",
      ].includes(
        accreditationStatus
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid accreditation status.",
      });
    }

    const status =
      req.body.status ||
      "ACTIVE";

    if (
      !isValidStatus(
        status,
        [
          "ACTIVE",
          "INACTIVE",
        ]
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid program status.",
      });
    }

    const program =
      await Program.create({
        departmentId,

        code,

        name,

        degreeLevel,

        durationYears,

        languageOfInstruction:
          clean(
            req.body
              .languageOfInstruction
          ) || "English",

        description:
          clean(
            req.body.description
          ) || null,

        accreditationStatus,

        status,
      });

    return res.status(201).json({
      message:
        "Program created successfully.",

      program,
    });
  } catch (error) {
    console.error(
      "CREATE PROGRAM ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to create program.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * UPDATE PROGRAM
 */

async function updateProgram(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid program ID.",
      });
    }

    const program =
      await Program.findByPk(id);

    if (!program) {
      return res.status(404).json({
        message:
          "Program not found.",
      });
    }

    const departmentId =
      req.body.departmentId ===
      undefined
        ? program.departmentId
        : getId(
            req.body.departmentId
          );

    if (!departmentId) {
      return res.status(400).json({
        message:
          "Valid departmentId is required.",
      });
    }

    const department =
      await Department.findByPk(
        departmentId
      );

    if (!department) {
      return res.status(404).json({
        message:
          "Department not found.",
      });
    }

    const code =
      req.body.code === undefined
        ? program.code
        : clean(
            req.body.code
          ).toUpperCase();

    const name =
      req.body.name === undefined
        ? program.name
        : clean(
            req.body.name
          );

    if (!code || !name) {
      return res.status(400).json({
        message:
          "Program code and name are required.",
      });
    }

    const duplicate =
      await Program.findOne({
        where: {
          code,
        },
      });

    if (
      duplicate &&
      duplicate.id !== id
    ) {
      return res.status(409).json({
        message:
          "Another program already uses this code.",
      });
    }

    const degreeLevel =
      req.body.degreeLevel ===
      undefined
        ? program.degreeLevel
        : req.body.degreeLevel;

    if (
      ![
        "DIPLOMA",
        "BACHELOR",
        "MASTER",
        "PHD",
      ].includes(degreeLevel)
    ) {
      return res.status(400).json({
        message:
          "Invalid degree level.",
      });
    }

    const durationYears =
      req.body.durationYears ===
      undefined
        ? program.durationYears
        : Number(
            req.body.durationYears
          );

    if (
      !Number.isInteger(
        Number(durationYears)
      ) ||
      Number(durationYears) < 1 ||
      Number(durationYears) > 10
    ) {
      return res.status(400).json({
        message:
          "Duration must be between 1 and 10 years.",
      });
    }

    if (Number(durationYears) > Number(department.durationYears || 4)) {
      return res.status(400).json({
        message: `Program duration cannot exceed this department's ${department.durationYears}-year limit.`,
      });
    }

    const accreditationStatus =
      req.body
        .accreditationStatus ===
      undefined
        ? program.accreditationStatus
        : req.body
            .accreditationStatus;

    if (
      ![
        "ACCREDITED",
        "PENDING",
        "NOT_ACCREDITED",
      ].includes(
        accreditationStatus
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid accreditation status.",
      });
    }

    const status =
      req.body.status === undefined
        ? program.status
        : req.body.status;

    if (
      !isValidStatus(
        status,
        [
          "ACTIVE",
          "INACTIVE",
        ]
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid program status.",
      });
    }

    await program.update({
      departmentId,

      code,

      name,

      degreeLevel,

      durationYears,

      languageOfInstruction:
        req.body
          .languageOfInstruction ===
        undefined
          ? program.languageOfInstruction
          : clean(
              req.body
                .languageOfInstruction
            ) || "English",

      description:
        req.body.description ===
        undefined
          ? program.description
          : clean(
              req.body.description
            ) || null,

      accreditationStatus,

      status,
    });

    return res.json({
      message:
        "Program updated successfully.",

      program,
    });
  } catch (error) {
    console.error(
      "UPDATE PROGRAM ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update program.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * DELETE PROGRAM
 */

async function deleteProgram(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid program ID.",
      });
    }

    const program =
      await Program.findByPk(id);

    if (!program) {
      return res.status(404).json({
        message:
          "Program not found.",
      });
    }

    const curriculumCount =
      await Curriculum.count({
        where: {
          programId: id,
        },
      });

    if (curriculumCount > 0) {
      return res.status(400).json({
        message:
          "This program cannot be deleted because curricula belong to it.",
      });
    }

    await program.destroy();

    return res.json({
      message:
        "Program deleted successfully.",
    });
  } catch (error) {
    console.error(
      "DELETE PROGRAM ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete program.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| CURRICULUM
|--------------------------------------------------------------------------
*/

/*
 * GET CURRICULA
 */

async function getCurricula(
  req,
  res
) {
  try {
    const where = {};

    if (
      req.query.programId
    ) {
      const programId =
        getId(
          req.query.programId
        );

      if (!programId) {
        return res.status(400).json({
          message:
            "Invalid program ID.",
        });
      }

      where.programId =
        programId;
    }

    const curricula =
      await Curriculum.findAll({
        where,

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
      curricula,

      count:
        curricula.length,
    });
  } catch (error) {
    console.error(
      "GET CURRICULA ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve curricula.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * CREATE CURRICULUM
 */

async function createCurriculum(
  req,
  res
) {
  try {
    const programId =
      getId(
        req.body.programId
      );

    const name =
      clean(req.body.name);

    const version =
      clean(
        req.body.version
      ) || "1.0";

    const effectiveYear =
      Number(
        req.body.effectiveYear
      );

    if (!programId) {
      return res.status(400).json({
        message:
          "Valid programId is required.",
      });
    }

    if (!name) {
      return res.status(400).json({
        message:
          "Curriculum name is required.",
      });
    }

    if (
      !Number.isInteger(
        effectiveYear
      ) ||
      effectiveYear < 2000 ||
      effectiveYear > 3000
    ) {
      return res.status(400).json({
        message:
          "Effective year must be between 2000 and 3000.",
      });
    }

    const program =
      await Program.findByPk(
        programId
      );

    if (!program) {
      return res.status(404).json({
        message:
          "Program not found.",
      });
    }

    const existing =
      await Curriculum.findOne({
        where: {
          programId,

          version,
        },
      });

    if (existing) {
      return res.status(409).json({
        message:
          "This curriculum version already exists for the selected program.",
      });
    }

    const status =
      req.body.status ||
      "DRAFT";

    if (
      ![
        "DRAFT",
        "ACTIVE",
        "ARCHIVED",
      ].includes(status)
    ) {
      return res.status(400).json({
        message:
          "Invalid curriculum status.",
      });
    }

    const minimumGraduationCredits =
      req.body
        .minimumGraduationCredits ===
      undefined
        ? 0
        : Number(
            req.body
              .minimumGraduationCredits
          );

    if (
      !Number.isFinite(
        minimumGraduationCredits
      ) ||
      minimumGraduationCredits < 0
    ) {
      return res.status(400).json({
        message:
          "Minimum graduation credits must be zero or greater.",
      });
    }

    const curriculum =
      await Curriculum.create({
        programId,

        name,

        version,

        effectiveYear,

        totalCredits:
          0,

        minimumGraduationCredits,

        description:
          clean(
            req.body.description
          ) || null,

        status,
      });

    return res.status(201).json({
      message:
        "Curriculum created successfully.",

      curriculum,
    });
  } catch (error) {
    console.error(
      "CREATE CURRICULUM ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to create curriculum.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * UPDATE CURRICULUM
 */

async function updateCurriculum(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid curriculum ID.",
      });
    }

    const curriculum =
      await Curriculum.findByPk(
        id
      );

    if (!curriculum) {
      return res.status(404).json({
        message:
          "Curriculum not found.",
      });
    }

    const programId =
      req.body.programId ===
      undefined
        ? curriculum.programId
        : getId(
            req.body.programId
          );

    if (!programId) {
      return res.status(400).json({
        message:
          "Valid programId is required.",
      });
    }

    const program =
      await Program.findByPk(
        programId
      );

    if (!program) {
      return res.status(404).json({
        message:
          "Program not found.",
      });
    }

    const name =
      req.body.name === undefined
        ? curriculum.name
        : clean(
            req.body.name
          );

    const version =
      req.body.version ===
      undefined
        ? curriculum.version
        : clean(
            req.body.version
          );

    if (!name || !version) {
      return res.status(400).json({
        message:
          "Curriculum name and version are required.",
      });
    }

    const duplicate =
      await Curriculum.findOne({
        where: {
          programId,

          version,
        },
      });

    if (
      duplicate &&
      duplicate.id !== id
    ) {
      return res.status(409).json({
        message:
          "Another curriculum already uses this version for the selected program.",
      });
    }

    const effectiveYear =
      req.body
        .effectiveYear ===
      undefined
        ? curriculum.effectiveYear
        : Number(
            req.body
              .effectiveYear
          );

    if (
      !Number.isInteger(
        effectiveYear
      ) ||
      effectiveYear < 2000 ||
      effectiveYear > 3000
    ) {
      return res.status(400).json({
        message:
          "Effective year must be between 2000 and 3000.",
      });
    }

    const minimumGraduationCredits =
      req.body
        .minimumGraduationCredits ===
      undefined
        ? curriculum.minimumGraduationCredits
        : Number(
            req.body
              .minimumGraduationCredits
          );

    if (
      !Number.isFinite(
        Number(
          minimumGraduationCredits
        )
      ) ||
      Number(
        minimumGraduationCredits
      ) < 0
    ) {
      return res.status(400).json({
        message:
          "Minimum graduation credits must be zero or greater.",
      });
    }

    const status =
      req.body.status ===
      undefined
        ? curriculum.status
        : req.body.status;

    if (
      ![
        "DRAFT",
        "ACTIVE",
        "ARCHIVED",
      ].includes(status)
    ) {
      return res.status(400).json({
        message:
          "Invalid curriculum status.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Archived curriculum protection
    |--------------------------------------------------------------------------
    */

    if (
      curriculum.status ===
        "ARCHIVED" &&
      status !== "ARCHIVED"
    ) {
      return res.status(400).json({
        message:
          "Archived curriculum cannot be reactivated through this operation.",
      });
    }

    await curriculum.update({
      programId,

      name,

      version,

      effectiveYear,

      minimumGraduationCredits,

      description:
        req.body.description ===
        undefined
          ? curriculum.description
          : clean(
              req.body.description
            ) || null,

      status,
    });

    return res.json({
      message:
        "Curriculum updated successfully.",

      curriculum,
    });
  } catch (error) {
    console.error(
      "UPDATE CURRICULUM ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update curriculum.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * DELETE CURRICULUM
 */

async function deleteCurriculum(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid curriculum ID.",
      });
    }

    const curriculum =
      await Curriculum.findByPk(
        id
      );

    if (!curriculum) {
      return res.status(404).json({
        message:
          "Curriculum not found.",
      });
    }

    if (
      curriculum.status ===
      "ACTIVE"
    ) {
      return res.status(400).json({
        message:
          "Active curricula cannot be deleted. Archive them instead.",
      });
    }

    await curriculum.destroy();

    return res.json({
      message:
        "Curriculum deleted successfully.",
    });
  } catch (error) {
    console.error(
      "DELETE CURRICULUM ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete curriculum.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| CURRICULUM COURSES
|--------------------------------------------------------------------------
*/

/*
 * Recalculate total credits
 */

async function recalculateCurriculumCredits(
  curriculumId
) {
  const items =
    await CurriculumCourse.findAll({
      where: {
        curriculumId,
      },
    });

  let totalCredits = 0;

  for (const item of items) {
    const course =
      await Course.findByPk(
        item.courseId
      );

    if (course) {
      totalCredits += Number(
        course.credits || 0
      );
    }
  }

  await Curriculum.update(
    {
      totalCredits,
    },

    {
      where: {
        id: curriculumId,
      },
    }
  );

  return totalCredits;
}

/*
 * GET CURRICULUM COURSES
 */

async function getCurriculumCourses(
  req,
  res
) {
  try {
    const curriculumId =
      getId(
        req.params.curriculumId
      );

    if (!curriculumId) {
      return res.status(400).json({
        message:
          "Invalid curriculum ID.",
      });
    }

    const items =
      await CurriculumCourse.findAll({
        where: {
          curriculumId,
        },

        order: [
          [
            "yearLevel",
            "ASC",
          ],

          [
            "semester",
            "ASC",
          ],

          [
            "sequenceNo",
            "ASC",
          ],

          ["id", "ASC"],
        ],
      });

    const result = [];

    let totalCredits = 0;

    let requiredCredits = 0;

    for (const item of items) {
      const course =
        await Course.findByPk(
          item.courseId
        );

      const courseData =
        course
          ? course.toJSON()
          : null;

      const credits =
        Number(
          course?.credits || 0
        );

      totalCredits +=
        credits;

      if (
        item.isRequired
      ) {
        requiredCredits +=
          credits;
      }

      result.push({
        ...item.toJSON(),

        course:
          courseData,
      });
    }

    return res.json({
      courses:
        result,

      totalCredits,

      requiredCredits,

      count:
        result.length,
    });
  } catch (error) {
    console.error(
      "GET CURRICULUM COURSES ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve curriculum courses.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * ADD COURSE TO CURRICULUM
 */

async function addCurriculumCourse(
  req,
  res
) {
  try {
    const curriculumId =
      getId(
        req.params.curriculumId
      );

    const courseId =
      getId(
        req.body.courseId
      );

    const yearLevel =
      Number(
        req.body.yearLevel
      );

    const semester =
      req.body.semester;

    if (!curriculumId) {
      return res.status(400).json({
        message:
          "Invalid curriculum ID.",
      });
    }

    if (!courseId) {
      return res.status(400).json({
        message:
          "Valid courseId is required.",
      });
    }

    if (
      !Number.isInteger(
        yearLevel
      ) ||
      yearLevel < 1 ||
      yearLevel > 10
    ) {
      return res.status(400).json({
        message:
          "Year level must be between 1 and 10.",
      });
    }

    if (
      !["I", "II"].includes(
        semester
      )
    ) {
      return res.status(400).json({
        message:
          "Semester must be I or II.",
      });
    }

    const curriculum =
      await Curriculum.findByPk(
        curriculumId
      );

    if (!curriculum) {
      return res.status(404).json({
        message:
          "Curriculum not found.",
      });
    }

    const maximumYearLevel = await getProgramYearLimit(curriculum.programId);
    if (yearLevel > maximumYearLevel) {
      return res.status(400).json({
        message: `This curriculum's program ends at Year ${maximumYearLevel}; courses cannot be assigned to Year ${yearLevel}.`,
      });
    }

    if (
      curriculum.status ===
      "ARCHIVED"
    ) {
      return res.status(400).json({
        message:
          "Archived curricula cannot be modified.",
      });
    }

    const course =
      await Course.findByPk(
        courseId
      );

    if (!course) {
      return res.status(404).json({
        message:
          "Course not found.",
      });
    }

    const duplicate =
      await CurriculumCourse.findOne({
        where: {
          curriculumId,

          courseId,
        },
      });

    if (duplicate) {
      return res.status(409).json({
        message:
          "This course is already included in the curriculum.",
      });
    }

    const categories = [
      "MAJOR",
      "MINOR",
      "GENERAL",
      "ELECTIVE",
      "SUPPORTING",
      "CORE",
    ];

    const courseCategory =
      req.body
        .courseCategory ||
      "CORE";

    if (
      !categories.includes(
        courseCategory
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid course category.",
      });
    }

    const isRequired =
      req.body.isRequired ===
      undefined
        ? true
        : Boolean(
            req.body.isRequired
          );

    const sequenceNo =
      req.body.sequenceNo ===
        undefined ||
      req.body.sequenceNo ===
        null ||
      req.body.sequenceNo ===
        ""
        ? null
        : Number(
            req.body.sequenceNo
          );

    if (
      sequenceNo !== null &&
      (!Number.isInteger(
        sequenceNo
      ) ||
        sequenceNo < 1)
    ) {
      return res.status(400).json({
        message:
          "Sequence number must be a positive integer.",
      });
    }

    const item =
      await CurriculumCourse.create({
        curriculumId,

        courseId,

        yearLevel,

        semester,

        courseCategory,

        isRequired,

        sequenceNo,

        notes:
          clean(
            req.body.notes
          ) || null,
      });

    const totalCredits =
      await recalculateCurriculumCredits(
        curriculumId
      );

    return res.status(201).json({
      message:
        "Course added to curriculum successfully.",

      item,

      totalCredits,
    });
  } catch (error) {
    console.error(
      "ADD CURRICULUM COURSE ERROR:",
      error
    );

    if (
      error.name ===
      "SequelizeUniqueConstraintError"
    ) {
      return res.status(409).json({
        message:
          "This course already exists in the curriculum.",
      });
    }

    return res.status(500).json({
      message:
        "Failed to add course to curriculum.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * UPDATE CURRICULUM COURSE
 */

async function updateCurriculumCourse(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid curriculum course ID.",
      });
    }

    const item =
      await CurriculumCourse.findByPk(
        id
      );

    if (!item) {
      return res.status(404).json({
        message:
          "Curriculum course item not found.",
      });
    }

    const curriculum =
      await Curriculum.findByPk(
        item.curriculumId
      );

    if (!curriculum) {
      return res.status(404).json({
        message:
          "Curriculum not found.",
      });
    }

    if (
      curriculum.status ===
      "ARCHIVED"
    ) {
      return res.status(400).json({
        message:
          "Archived curricula cannot be modified.",
      });
    }

    const yearLevel =
      req.body.yearLevel ===
      undefined
        ? item.yearLevel
        : Number(
            req.body.yearLevel
          );

    if (
      !Number.isInteger(
        yearLevel
      ) ||
      yearLevel < 1 ||
      yearLevel > 10
    ) {
      return res.status(400).json({
        message:
          "Year level must be between 1 and 10.",
      });
    }

    const maximumYearLevel = await getProgramYearLimit(curriculum.programId);
    if (yearLevel > maximumYearLevel) {
      return res.status(400).json({
        message: `This curriculum's program ends at Year ${maximumYearLevel}; courses cannot be assigned to Year ${yearLevel}.`,
      });
    }

    const semester =
      req.body.semester ===
      undefined
        ? item.semester
        : req.body.semester;

    if (
      !["I", "II"].includes(
        semester
      )
    ) {
      return res.status(400).json({
        message:
          "Semester must be I or II.",
      });
    }

    const categories = [
      "MAJOR",
      "MINOR",
      "GENERAL",
      "ELECTIVE",
      "SUPPORTING",
      "CORE",
    ];

    const courseCategory =
      req.body
        .courseCategory ===
      undefined
        ? item.courseCategory
        : req.body
            .courseCategory;

    if (
      !categories.includes(
        courseCategory
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid course category.",
      });
    }

    const isRequired =
      req.body.isRequired ===
      undefined
        ? item.isRequired
        : Boolean(
            req.body.isRequired
          );

    let sequenceNo =
      req.body.sequenceNo;

    if (
      sequenceNo ===
        undefined ||
      sequenceNo ===
        null ||
      sequenceNo ===
        ""
    ) {
      sequenceNo =
        item.sequenceNo;
    } else {
      sequenceNo =
        Number(sequenceNo);

      if (
        !Number.isInteger(
          sequenceNo
        ) ||
        sequenceNo < 1
      ) {
        return res.status(400).json({
          message:
            "Sequence number must be a positive integer.",
        });
      }
    }

    await item.update({
      yearLevel,

      semester,

      courseCategory,

      isRequired,

      sequenceNo,

      notes:
        req.body.notes ===
        undefined
          ? item.notes
          : clean(
              req.body.notes
            ) || null,
    });

    const totalCredits =
      await recalculateCurriculumCredits(
        item.curriculumId
      );

    return res.json({
      message:
        "Curriculum course updated successfully.",

      item,

      totalCredits,
    });
  } catch (error) {
    console.error(
      "UPDATE CURRICULUM COURSE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update curriculum course.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
 * DELETE CURRICULUM COURSE
 */

async function deleteCurriculumCourse(
  req,
  res
) {
  try {
    const id =
      getId(req.params.id);

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid curriculum course ID.",
      });
    }

    const item =
      await CurriculumCourse.findByPk(
        id
      );

    if (!item) {
      return res.status(404).json({
        message:
          "Curriculum course item not found.",
      });
    }

    const curriculum =
      await Curriculum.findByPk(
        item.curriculumId
      );

    if (
      curriculum?.status ===
      "ARCHIVED"
    ) {
      return res.status(400).json({
        message:
          "Archived curricula cannot be modified.",
      });
    }

    const curriculumId =
      item.curriculumId;

    await item.destroy();

    const totalCredits =
      await recalculateCurriculumCredits(
        curriculumId
      );

    return res.json({
      message:
        "Course removed from curriculum successfully.",

      totalCredits,
    });
  } catch (error) {
    console.error(
      "DELETE CURRICULUM COURSE ERROR:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to remove curriculum course.",

      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| EXPORT
|--------------------------------------------------------------------------
*/

module.exports = {
  getAcademicStructure,

  getColleges,
  createCollege,
  updateCollege,
  deleteCollege,

  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,

  getPrograms,
  createProgram,
  updateProgram,
  deleteProgram,

  getCurricula,
  createCurriculum,
  updateCurriculum,
  deleteCurriculum,

  getCurriculumCourses,
  addCurriculumCourse,
  updateCurriculumCourse,
  deleteCurriculumCourse,
};
