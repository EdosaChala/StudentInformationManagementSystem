const { Op } = require("sequelize");
const { normalizeEthiopianMobile } = require("../utils/ethiopianValidation");

const {
  Student,
  User,
  Program,
  Curriculum,
  Department,
  College,
  Enrollment,
  CourseSection,
  AcademicTerm,
} = require("../models");


/*
|--------------------------------------------------------------------------
| HELPERS
|--------------------------------------------------------------------------
*/


/*
|--------------------------------------------------------------------------
| Get authenticated user from database
|--------------------------------------------------------------------------
|
| Do not trust departmentId or role information coming from
| the frontend/localStorage.
|
| req.user.id comes from the verified JWT.
|
*/

async function getAuthenticatedUser(
  req
) {
  if (!req.user?.id) {
    return null;
  }

  return User.findByPk(
    req.user.id,
    {
      attributes: [
        "id",
        "firstName",
        "lastName",
        "email",
        "role",
        "departmentId",
        "collegeId",
        "isActive",
      ],

      include: [
        {
          model: Department,
          as: "department",
          required: false,

          attributes: [
            "id",
            "code",
            "name",
            "durationYears",
            "program",
            "status",
          ],

          include: [
            {
              model: College,
              as: "college",
              required: false,

              attributes: [
                "id",
                "code",
                "name",
                "status",
              ],
            },
          ],
        },
      ],
    }
  );
}


/*
|--------------------------------------------------------------------------
| Require active authenticated user
|--------------------------------------------------------------------------
*/

async function requireActiveUser(
  req,
  res
) {
  const user =
    await getAuthenticatedUser(
      req
    );

  if (!user) {
    res.status(401).json({
      message:
        "Authenticated user could not be found.",
    });

    return null;
  }

  if (!user.isActive) {
    res.status(403).json({
      message:
        "Your account is inactive.",
    });

    return null;
  }

  return user;
}


/*
|--------------------------------------------------------------------------
| Normalize email
|--------------------------------------------------------------------------
*/

function normalizeEmail(
  email
) {
  if (
    typeof email !== "string"
  ) {
    return email;
  }

  return email
    .trim()
    .toLowerCase();
}


/*
|--------------------------------------------------------------------------
| Build common student includes
|--------------------------------------------------------------------------
|
| This gives the frontend enough information to display:
|
| Student
| Program
| Department
| College
| Curriculum
|
|--------------------------------------------------------------------------
*/

function getStudentIncludes() {
  return [
    {
      model: User,
      as: "user",

      required: false,

      attributes: [
        "id",
        "firstName",
        "lastName",
        "email",
        "role",
        "departmentId",
        "collegeId",
        "isActive",
      ],

      include: [
        {
          model: Department,
          as: "department",
          required: false,
          attributes: ["id", "code", "name", "collegeId", "durationYears", "program", "status"],
          include: [
            {
              model: College,
              as: "college",
              required: false,
              attributes: ["id", "code", "name", "status"],
            },
          ],
        },
      ],
    },

    {
      model: Program,
      as: "program",

      required: false,

      attributes: [
        "id",
        "code",
        "name",
        "degreeLevel",
        "durationYears",
        "departmentId",
        "status",
      ],

      include: [
        {
          model: Department,
          as: "department",

          required: false,

          attributes: [
            "id",
            "code",
            "name",
            "collegeId",
            "durationYears",
            "program",
            "status",
          ],

          include: [
            {
              model: College,
              as: "college",

              required: false,

              attributes: [
                "id",
                "code",
                "name",
                "status",
              ],
            },
          ],
        },
      ],
    },

    {
      model: Curriculum,
      as: "curriculum",

      required: false,

      attributes: [
        "id",
        "programId",
        "name",
        "version",
        "minimumGraduationCredits",
        "totalCredits",
        "status",
      ],

      include: [
        {
          model: Program,
          as: "program",

          required: false,

          attributes: [
            "id",
            "code",
            "name",
            "departmentId",
          ],
        },
      ],
    },
  ];
}


async function getCollegeStudentScope(currentUser) {
  const collegeId = Number(currentUser.collegeId);
  if (!Number.isInteger(collegeId) || collegeId <= 0) {
    return { error: "Your COLLEAGUE DEAN account is not assigned to a college." };
  }

  const departments = await Department.findAll({
    where: { collegeId },
    attributes: ["id", "code", "name"],
  });
  const departmentIds = departments.map((department) => Number(department.id));
  if (!departmentIds.length) {
    return { where: { id: { [Op.eq]: -1 } }, departmentIds: [], departments: [], programIds: [], studentUserIds: [], collegeId };
  }

  const [programs, studentUsers] = await Promise.all([
    Program.findAll({
      where: { departmentId: { [Op.in]: departmentIds } },
      attributes: ["id"],
    }),
    User.findAll({
      where: {
        departmentId: { [Op.in]: departmentIds },
      },
      attributes: ["id"],
    }),
  ]);

  const branches = [];
  const programIds = programs.map((program) => Number(program.id));
  const studentUserIds = studentUsers.map((studentUser) => Number(studentUser.id));
  if (programIds.length) {
    branches.push({ programId: { [Op.in]: programIds } });
  }
  if (studentUserIds.length) {
    // Scope through linked student profiles' current department assignment.
    // Do not depend on the account role: older freshman accounts may have a
    // stale role even though their Student profile is valid and linked here.
    branches.push({ userId: { [Op.in]: studentUserIds } });
  }

  return {
    where: branches.length ? { [Op.or]: branches } : { id: { [Op.eq]: -1 } },
    departmentIds,
    departments: departments.map((department) => ({
      id: Number(department.id),
      code: department.code,
      name: department.name,
    })),
    programIds,
    studentUserIds,
    collegeId,
  };
}

function studentBelongsToCollege(student, collegeScope) {
  const assignedStudentUserIds = new Set(
    (collegeScope?.studentUserIds || []).map(Number)
  );
  if (assignedStudentUserIds.has(Number(student.userId))) {
    return true;
  }

  const assignedDepartmentId = student.user?.departmentId;
  if (assignedDepartmentId !== null && assignedDepartmentId !== undefined) {
    // A current assignment outside this college is authoritative; do not use
    // the program to pull the student into another college's list.
    return false;
  }

  // Legacy accounts without a department assignment fall back to a program
  // that was already verified to belong to this college.
  const allowedProgramIds = new Set(
    (collegeScope?.programIds || []).map(Number)
  );
  return allowedProgramIds.has(Number(student.programId));
}

/*
|--------------------------------------------------------------------------
| Validate academic placement
|--------------------------------------------------------------------------
|
| Student:
|    programId
|       ↓
|    Program.departmentId
|
| curriculumId:
|       ↓
|    Curriculum.programId
|
| These relationships must be internally consistent.
|
|--------------------------------------------------------------------------
*/

async function validateAcademicPlacement(
  {
    programId,
    curriculumId,
  },
  departmentId = null
) {
  let program = null;
  let curriculum = null;

  /*
  |--------------------------------------------------------------------------
  | Program
  |--------------------------------------------------------------------------
  */

  if (programId !== undefined &&
      programId !== null &&
      programId !== "") {
    program =
      await Program.findByPk(
        programId,
        {
          attributes: [
            "id",
            "code",
            "name",
            "departmentId",
            "status",
          ],

          include: [
            {
              model: Department,
              as: "department",

              attributes: [
                "id",
                "code",
                "name",
                "status",
              ],
            },
          ],
        }
      );

    if (!program) {
      return {
        valid: false,
        status: 404,
        message:
          "Selected academic program was not found.",
      };
    }

    if (
      program.status !==
      "ACTIVE"
    ) {
      return {
        valid: false,
        status: 400,
        message:
          "Students cannot be assigned to an inactive academic program.",
      };
    }

    /*
    * Department scope.
    */

    if (
      departmentId !== null &&
      Number(
        program.departmentId
      ) !==
        Number(departmentId)
    ) {
      return {
        valid: false,
        status: 403,
        message:
          "The selected program does not belong to your department.",
      };
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Curriculum
  |--------------------------------------------------------------------------
  */

  if (
    curriculumId !== undefined &&
    curriculumId !== null &&
    curriculumId !== ""
  ) {
    curriculum =
      await Curriculum.findByPk(
        curriculumId,
        {
          attributes: [
            "id",
            "programId",
            "name",
            "version",
            "minimumGraduationCredits",
            "totalCredits",
            "status",
          ],
        }
      );

    if (!curriculum) {
      return {
        valid: false,
        status: 404,
        message:
          "Selected curriculum was not found.",
      };
    }

    if (
      curriculum.status !==
      "ACTIVE"
    ) {
      return {
        valid: false,
        status: 400,
        message:
          "Students cannot be assigned to an inactive curriculum.",
      };
    }

    /*
    * Curriculum must belong to selected program.
    */

    if (
      program &&
      Number(
        curriculum.programId
      ) !==
        Number(program.id)
    ) {
      return {
        valid: false,
        status: 400,
        message:
          "The selected curriculum does not belong to the selected program.",
      };
    }

    /*
    * If only curriculumId is supplied, determine its program.
    */

    if (!program) {
      program =
        await Program.findByPk(
          curriculum.programId,
          {
            attributes: [
              "id",
              "code",
              "name",
              "departmentId",
              "status",
            ],
          }
        );

      if (!program) {
        return {
          valid: false,
          status: 400,
          message:
            "The curriculum is linked to an invalid academic program.",
        };
      }

      if (
        program.status !==
        "ACTIVE"
      ) {
        return {
          valid: false,
          status: 400,
          message:
            "The curriculum belongs to an inactive academic program.",
        };
      }

      /*
      * Department scope.
      */

      if (
        departmentId !== null &&
        Number(
          program.departmentId
        ) !==
          Number(departmentId)
      ) {
        return {
          valid: false,
          status: 403,
          message:
            "The selected curriculum does not belong to your department.",
        };
      }
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Return validated academic placement
  |--------------------------------------------------------------------------
  */

  return {
    valid: true,
    program,
    curriculum,
  };
}


/*
|--------------------------------------------------------------------------
| Check whether a student belongs to a department
|--------------------------------------------------------------------------
*/

function studentBelongsToDepartment(
  student,
  departmentId,
  includeUnplacedStudents = false
) {
  if (!departmentId) {
    return false;
  }

  // Freshmen remain without a program/curriculum while they are held in
  // General Department. They must be fully approved first: approval activates
  // the linked user account, while pending freshman applications remain
  // inactive and must stay hidden from Department Head views.
  if (
    includeUnplacedStudents &&
    !student?.programId &&
    !student?.curriculumId
  ) {
    return student?.user?.isActive === true;
  }

  return [
    student?.user?.departmentId,
    student?.program?.departmentId,
  ].some((studentDepartmentId) =>
    studentDepartmentId &&
    Number(studentDepartmentId) === Number(departmentId)
  );
}


/*
|--------------------------------------------------------------------------
| CREATE STUDENT
|--------------------------------------------------------------------------
|
| This controller supports:
|
| ADMIN
| REGISTRAR
| DEPARTMENT_HEAD
|
| depending on the route authorization.
|
| The actual route will decide which roles can create.
|
|--------------------------------------------------------------------------
*/

async function createStudent(
  req,
  res
) {
  try {
    const currentUser =
      await requireActiveUser(
        req,
        res
      );

    if (!currentUser) {
      return;
    }

    const {
      userId,
      studentId,
      firstName,
      lastName,
      email,
      dateOfBirth,
      gender,
      phone,
      address,
      enrollmentDate,
      status,
      programId,
      curriculumId,
    } = req.body;

    const normalizedPhone = normalizeEthiopianMobile(phone);
    if (String(phone ?? "").trim() && !normalizedPhone) {
      return res.status(400).json({
        message: "Enter a valid Ethiopian mobile number: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Required fields
    |--------------------------------------------------------------------------
    */

    if (
      !studentId ||
      !firstName ||
      !lastName ||
      !email
    ) {
      return res.status(400).json({
        message:
          "studentId, firstName, lastName, and email are required.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Normalize email
    |--------------------------------------------------------------------------
    */

    const normalizedEmail =
      normalizeEmail(email);

    /*
    |--------------------------------------------------------------------------
    | Student ID duplicate check
    |--------------------------------------------------------------------------
    */

    const existingStudent =
      await Student.findOne({
        where: {
          studentId:
            String(studentId)
              .trim()
              .toUpperCase(),
        },
      });

    if (existingStudent) {
      return res.status(409).json({
        message:
          "A student with this student ID already exists.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Email duplicate check
    |--------------------------------------------------------------------------
    */

    const existingEmail =
      await Student.findOne({
        where: {
          email:
            normalizedEmail,
        },
      });

    if (existingEmail) {
      return res.status(409).json({
        message:
          "A student with this email already exists.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Department scope for staff
    |--------------------------------------------------------------------------
    */

    let scopedDepartmentId =
      null;

    if (
      currentUser.role ===
        "DEPARTMENT_HEAD" ||
      currentUser.role ===
        "LECTURE"
    ) {
      if (!currentUser.departmentId) {
        return res.status(403).json({
          message:
            "Your account is not assigned to a department.",
        });
      }

      scopedDepartmentId =
        currentUser.departmentId;
    }

    /*
    |--------------------------------------------------------------------------
    | Academic placement
    |--------------------------------------------------------------------------
    */

    const placement =
      await validateAcademicPlacement(
        {
          programId,
          curriculumId,
        },

        scopedDepartmentId
      );

    if (!placement.valid) {
      return res.status(
        placement.status
      ).json({
        message:
          placement.message,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | User link validation
    |--------------------------------------------------------------------------
    |
    | A user account can only belong to one student profile.
    |
    */

    if (
      userId !== undefined &&
      userId !== null &&
      userId !== ""
    ) {
      const linkedStudent =
        await Student.findOne({
          where: {
            userId,
          },
        });

      if (
        linkedStudent
      ) {
        return res.status(409).json({
          message:
            "This user account is already linked to a student profile.",
        });
      }

      const user =
        await User.findByPk(
          userId
        );

      if (!user) {
        return res.status(404).json({
          message:
            "The selected user account was not found.",
        });
      }

      if (
        user.role !==
        "STUDENT"
      ) {
        return res.status(400).json({
          message:
            "A student profile can only be linked to a STUDENT user account.",
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Enrollment date
    |--------------------------------------------------------------------------
    */

    const finalEnrollmentDate =
      enrollmentDate ||
      new Date()
        .toISOString()
        .slice(0, 10);

    /*
    |--------------------------------------------------------------------------
    | Create
    |--------------------------------------------------------------------------
    */

    const student =
      await Student.create({
        userId:
          userId || null,

        programId:
          programId || null,

        curriculumId:
          curriculumId || null,

        studentId:
          String(studentId)
            .trim()
            .toUpperCase(),

        firstName:
          String(firstName)
            .trim(),

        lastName:
          String(lastName)
            .trim(),

        email:
          normalizedEmail,

        dateOfBirth:
          dateOfBirth || null,

        gender:
          gender || null,

        phone:
          normalizedPhone || null,

        address:
          address || null,

        enrollmentDate:
          finalEnrollmentDate,

        status:
          status || "ACTIVE",
      });

    /*
    |--------------------------------------------------------------------------
    | Reload with relationships
    |--------------------------------------------------------------------------
    */

    const createdStudent =
      await Student.findByPk(
        student.id,
        {
          include:
            getStudentIncludes(),
        }
      );

    return res.status(201).json({
      message:
        "Student created successfully.",

      student:
        createdStudent,
    });
  } catch (error) {
    console.error(
      "Create student error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to create student.",
    });
  }
}


/*
|--------------------------------------------------------------------------
| GET ALL STUDENTS
|--------------------------------------------------------------------------
|
| ADMIN / REGISTRAR
|     → all students
|
| DEPARTMENT_HEAD
|     → own department
|
| LECTURE
|     → own department
|
| STUDENT
|     → own profile only
|
|--------------------------------------------------------------------------
*/

async function getAllStudents(
  req,
  res
) {
  try {
    const currentUser =
      await requireActiveUser(
        req,
        res
      );

    if (!currentUser) {
      return;
    }

    res.set("Cache-Control", "private, no-store, no-cache, must-revalidate");

    /*
    |--------------------------------------------------------------------------
    | University-wide staff
    |--------------------------------------------------------------------------
    */

    if (
      currentUser.role !==
        "ADMIN" &&
      currentUser.role !==
        "REGISTRAR" &&
      currentUser.role !==
        "DEPARTMENT_HEAD" &&
      currentUser.role !==
        "LECTURE" &&
      currentUser.role !==
        "COLLEAGUE_DEAN" &&
      currentUser.role !==
        "STUDENT"
    ) {
      return res.status(403).json({
        message:
          "You do not have permission to view student records.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Student self-service
    |--------------------------------------------------------------------------
    */

    if (
      currentUser.role ===
      "STUDENT"
    ) {
      const student =
        await Student.findOne({
          where: {
            userId:
              currentUser.id,
          },

          include:
            getStudentIncludes(),
        });

      if (!student) {
        return res.status(404).json({
          message:
            "Your student profile could not be found.",
        });
      }

      return res.status(200).json({
        students: [
          student,
        ],

        count: 1,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Department scoped staff
    |--------------------------------------------------------------------------
    */

    let collegeScope = null;
    if (currentUser.role === "COLLEAGUE_DEAN") {
      collegeScope = await getCollegeStudentScope(currentUser);
      if (collegeScope.error) {
        return res.status(403).json({ message: collegeScope.error });
      }
    }

    const where = collegeScope?.where || {};
    let programRequired = false;

    if (currentUser.role === "DEPARTMENT_HEAD") {
      if (
        !currentUser.departmentId
      ) {
        return res.status(403).json({
          message:
            "Your account is not assigned to a department.",
        });
      }

    } else if (currentUser.role === "LECTURE") {
      if (!currentUser.departmentId) {
        return res.status(403).json({
          message:
            "Your account is not assigned to a department.",
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Query
    |--------------------------------------------------------------------------
    */

    let students =
      await Student.findAll({
        where,

        include: [
          {
            model: User,
            as: "user",
            required: false,

            attributes: [
              "id",
              "firstName",
              "lastName",
              "email",
              "role",
              "departmentId",
              "collegeId",
              "isActive",
            ],
            include: [
              {
                model: Department,
                as: "department",
                required: false,
                attributes: ["id", "code", "name", "collegeId", "status"],
              },
            ],
          },

          {
            model: Program,
            as: "program",

            /*
            * For Department Head and Faculty,
            * program must exist because department
            * scope is derived through Program.
            */

            required:
              programRequired,

            attributes: [
              "id",
              "code",
              "name",
              "degreeLevel",
              "durationYears",
              "departmentId",
              "status",
            ],

            where:
              programRequired
                ? {
                    departmentId:
                      currentUser.departmentId,
                  }
                : undefined,

            include: [
              {
                model: Department,
                as: "department",

                required: false,

                attributes: [
                  "id",
                  "code",
                  "name",
                  "collegeId",
                  "status",
                ],

                include: [
                  {
                    model: College,
                    as: "college",

                    required: false,

                    attributes: [
                      "id",
                      "code",
                      "name",
                      "status",
                    ],
                  },
                ],
              },
            ],
          },

          {
            model: Curriculum,
            as: "curriculum",

            required: false,

            attributes: [
              "id",
              "programId",
              "name",
              "version",
              "minimumGraduationCredits",
              "totalCredits",
              "status",
            ],
          },
        ],

        order: [
          ["firstName", "ASC"],
          ["lastName", "ASC"],
        ],
      });

    if (
      currentUser.role === "DEPARTMENT_HEAD" ||
      currentUser.role === "LECTURE"
    ) {
      students = students.filter((student) => {
        // Pending freshman accounts remain inactive until approval by the
        // Admin/Registrar. They must not be exposed to department staff.
        if (student.user?.isActive === false) {
          return false;
        }

        return studentBelongsToDepartment(
          student,
          currentUser.departmentId,
          currentUser.department?.code === "GENERAL" ||
          currentUser.department?.name === "General Department"
        );
      });
    }

    if (collegeScope) {
      students = students.filter((student) =>
        studentBelongsToCollege(student, collegeScope)
      );
    }

    if (
      currentUser.role === "ADMIN" ||
      currentUser.role === "REGISTRAR"
    ) {
      const studentIds = students.map((student) => student.id);
      if (studentIds.length) {
        const enrollments = await Enrollment.findAll({
          where: {
            studentId: studentIds,
            status: ["ENROLLED", "COMPLETED", "WITHDRAWN", "DROPPED"],
          },
          attributes: ["studentId"],
          include: [
            {
              model: CourseSection,
              as: "courseSection",
              required: true,
              attributes: ["id"],
              include: [
                {
                  model: AcademicTerm,
                  as: "academicTerm",
                  required: true,
                  attributes: ["academicYear"],
                },
              ],
            },
          ],
        });

        const academicYearsByStudent = new Map();
        for (const enrollment of enrollments) {
          const academicYear = enrollment.courseSection?.academicTerm?.academicYear;
          if (academicYear === null || academicYear === undefined || academicYear === "") {
            continue;
          }
          const years = academicYearsByStudent.get(enrollment.studentId) || new Set();
          years.add(String(academicYear));
          academicYearsByStudent.set(enrollment.studentId, years);
        }

        for (const student of students) {
          student.setDataValue(
            "academicYears",
            [...(academicYearsByStudent.get(student.id) || [])].sort()
          );
        }
      }
    }

    return res.status(200).json({
      students,

      count:
        students.length,

      scope:
        currentUser.role === "ADMIN" || currentUser.role === "REGISTRAR"
          ? "UNIVERSITY"
          : currentUser.role === "COLLEAGUE_DEAN"
            ? "COLLEGE"
            : "DEPARTMENT",

      departmentId: currentUser.departmentId || null,
      collegeId: currentUser.role === "COLLEAGUE_DEAN" ? Number(currentUser.collegeId) : null,
      scopeDetails: collegeScope
        ? {
            collegeId: collegeScope.collegeId,
            departments: collegeScope.departments,
            linkedAccountsInCollegeDepartments: collegeScope.studentUserIds.length,
            programsInCollegeDepartments: collegeScope.programIds.length,
            returnedStudents: students.length,
          }
        : null,
    });
  } catch (error) {
    console.error(
      "Get students error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve students.",
    });
  }
}


/*
|--------------------------------------------------------------------------
| GET ONE STUDENT
|--------------------------------------------------------------------------
|
| The same scope rules are applied to a single-record lookup.
|
|--------------------------------------------------------------------------
*/

async function getStudentById(
  req,
  res
) {
  try {
    const currentUser =
      await requireActiveUser(
        req,
        res
      );

    if (!currentUser) {
      return;
    }

    res.set("Cache-Control", "private, no-store, no-cache, must-revalidate");

    const {
      id,
    } = req.params;

    const student =
      await Student.findByPk(
        id,
        {
          include:
            getStudentIncludes(),
        }
      );

    if (!student) {
      return res.status(404).json({
        message:
          "Student not found.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | STUDENT
    |--------------------------------------------------------------------------
    */

    if (
      currentUser.role ===
      "STUDENT"
    ) {
      if (
        Number(
          student.userId
        ) !==
        Number(
          currentUser.id
        )
      ) {
        return res.status(403).json({
          message:
            "Access denied. You can only view your own student profile.",
        });
      }
    }

    if (currentUser.role === "COLLEAGUE_DEAN") {
      const collegeScope = await getCollegeStudentScope(currentUser);
      if (collegeScope.error) {
        return res.status(403).json({ message: collegeScope.error });
      }
      if (!studentBelongsToCollege(student, collegeScope)) {
        return res.status(403).json({
          message: "Access denied. This student is outside your college.",
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | DEPARTMENT HEAD / LECTURE
    |--------------------------------------------------------------------------
    */

    if (
      currentUser.role ===
        "DEPARTMENT_HEAD" ||
      currentUser.role ===
        "LECTURE"
    ) {
      if (
        !currentUser.departmentId
      ) {
        return res.status(403).json({
          message:
            "Your account is not assigned to a department.",
        });
      }

      if (
        !studentBelongsToDepartment(
          student,
          currentUser.departmentId
        )
      ) {
        return res.status(403).json({
          message:
            "Access denied. This student does not belong to your department.",
        });
      }
    }

    return res.status(200).json({
      student,
    });
  } catch (error) {
    console.error(
      "Get student error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve student.",
    });
  }
}


/*
|--------------------------------------------------------------------------
| UPDATE STUDENT
|--------------------------------------------------------------------------
|
| Department Head may only update students in his department
| when the route allows that role.
|
| Faculty should normally NOT be given student-edit permissions.
|
|--------------------------------------------------------------------------
*/

async function updateStudent(
  req,
  res
) {
  try {
    const currentUser =
      await requireActiveUser(
        req,
        res
      );

    if (!currentUser) {
      return;
    }

    /*
    |--------------------------------------------------------------------------
    | Load student
    |--------------------------------------------------------------------------
    */

    const student =
      await Student.findByPk(
        req.params.id,
        {
          include:
            getStudentIncludes(),
        }
      );

    if (!student) {
      return res.status(404).json({
        message:
          "Student not found.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Department scope
    |--------------------------------------------------------------------------
    */

    const isDepartmentScopedUser =
      currentUser.role ===
        "DEPARTMENT_HEAD" ||
      currentUser.role ===
        "LECTURE";

    if (
      isDepartmentScopedUser
    ) {
      if (
        !currentUser.departmentId
      ) {
        return res.status(403).json({
          message:
            "Your account is not assigned to a department.",
        });
      }

      /*
      * Existing student must already belong to this department.
      */

      if (
        !studentBelongsToDepartment(
          student,
          currentUser.departmentId
        )
      ) {
        return res.status(403).json({
          message:
            "Access denied. This student is outside your department.",
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Student cannot update own academic record here
    |--------------------------------------------------------------------------
    */

    if (
      currentUser.role ===
      "STUDENT"
    ) {
      return res.status(403).json({
        message:
          "Students cannot modify academic student records.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | College
    |--------------------------------------------------------------------------
    */

    if (
      currentUser.role ===
      "COLLEAGUE_DEAN"
    ) {
      return res.status(403).json({
        message:
          "College accounts cannot modify academic student records.",
      });
    }

    const {
      studentId,
      firstName,
      lastName,
      email,
      dateOfBirth,
      gender,
      phone,
      address,
      enrollmentDate,
      status,
      programId,
      curriculumId,
    } = req.body;

    const phoneValue = phone !== undefined ? phone : student.phone;
    const normalizedPhone = normalizeEthiopianMobile(phoneValue);
    if (String(phoneValue ?? "").trim() && !normalizedPhone) {
      return res.status(400).json({
        message: "Enter a valid Ethiopian mobile number: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Normalize new values
    |--------------------------------------------------------------------------
    */

    const normalizedStudentId =
      studentId !== undefined &&
      studentId !== null
        ? String(studentId)
            .trim()
            .toUpperCase()
        : student.studentId;

    const normalizedEmail =
      email !== undefined &&
      email !== null
        ? normalizeEmail(email)
        : student.email;

    /*
    |--------------------------------------------------------------------------
    | Student ID duplicate check
    |--------------------------------------------------------------------------
    */

    if (
      normalizedStudentId !==
      student.studentId
    ) {
      const existingStudent =
        await Student.findOne({
          where: {
            studentId:
              normalizedStudentId,
          },
        });

      if (
        existingStudent &&
        Number(
          existingStudent.id
        ) !==
          Number(
            student.id
          )
      ) {
        return res.status(409).json({
          message:
            "A student with this student ID already exists.",
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Email duplicate check
    |--------------------------------------------------------------------------
    */

    if (
      normalizedEmail !==
      student.email
    ) {
      const existingEmail =
        await Student.findOne({
          where: {
            email:
              normalizedEmail,
          },
        });

      if (
        existingEmail &&
        Number(
          existingEmail.id
        ) !==
          Number(
            student.id
          )
      ) {
        return res.status(409).json({
          message:
            "A student with this email already exists.",
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Determine final academic placement
    |--------------------------------------------------------------------------
    */

    const finalProgramId =
      programId !== undefined
        ? programId
        : student.programId;

    const finalCurriculumId =
      curriculumId !== undefined
        ? curriculumId
        : student.curriculumId;

    const placement =
      await validateAcademicPlacement(
        {
          programId:
            finalProgramId,

          curriculumId:
            finalCurriculumId,
        },

        isDepartmentScopedUser
          ? currentUser.departmentId
          : null
      );

    if (!placement.valid) {
      return res.status(
        placement.status
      ).json({
        message:
          placement.message,
      });
    }

    if (finalProgramId) {
      const targetProgram = await Program.findByPk(finalProgramId);
      const targetDepartment = targetProgram
        ? await Department.findByPk(targetProgram.departmentId)
        : null;
      const maxYearLevel = Math.min(
        Number(targetProgram?.durationYears || targetDepartment?.durationYears || 10),
        Number(targetDepartment?.durationYears || targetProgram?.durationYears || 10)
      );
      if (Number(student.yearLevel || 1) > maxYearLevel) {
        return res.status(400).json({
          message: `This student's current Year ${student.yearLevel} exceeds the selected program's maximum Year ${maxYearLevel}. Update the year level or choose a longer program.`,
        });
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Update
    |--------------------------------------------------------------------------
    */

    await student.update({
      studentId:
        normalizedStudentId,

      firstName:
        firstName !== undefined
          ? String(firstName).trim()
          : student.firstName,

      lastName:
        lastName !== undefined
          ? String(lastName).trim()
          : student.lastName,

      email:
        normalizedEmail,

      dateOfBirth:
        dateOfBirth !== undefined
          ? dateOfBirth || null
          : student.dateOfBirth,

      gender:
        gender !== undefined
          ? gender || null
          : student.gender,

      phone:
        phone !== undefined
          ? normalizedPhone || null
          : student.phone,

      address:
        address !== undefined
          ? address || null
          : student.address,

      enrollmentDate:
        enrollmentDate !== undefined
          ? enrollmentDate || null
          : student.enrollmentDate,

      status:
        status !== undefined
          ? status
          : student.status,

      programId:
        finalProgramId || null,

      curriculumId:
        finalCurriculumId || null,
    });

    /*
    |--------------------------------------------------------------------------
    | Reload
    |--------------------------------------------------------------------------
    */

    const updatedStudent =
      await Student.findByPk(
        student.id,
        {
          include:
            getStudentIncludes(),
        }
      );

    return res.status(200).json({
      message:
        "Student updated successfully.",

      student:
        updatedStudent,
    });
  } catch (error) {
    console.error(
      "Update student error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update student.",
    });
  }
}


/*
|--------------------------------------------------------------------------
| DELETE STUDENT
|--------------------------------------------------------------------------
|
| This controller should normally be exposed only to ADMIN.
|
| A real university system should generally prefer deactivation
| over physical deletion once academic records exist.
|
|--------------------------------------------------------------------------
*/

async function deleteStudent(
  req,
  res
) {
  try {
    const currentUser =
      await requireActiveUser(
        req,
        res
      );

    if (!currentUser) {
      return;
    }

    /*
    |--------------------------------------------------------------------------
    | Only ADMIN should permanently delete
    |--------------------------------------------------------------------------
    */

    if (
      currentUser.role !==
      "ADMIN"
    ) {
      return res.status(403).json({
        message:
          "Only an Administrator can permanently delete a student record.",
      });
    }

    const student =
      await Student.findByPk(
        req.params.id
      );

    if (!student) {
      return res.status(404).json({
        message:
          "Student not found.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Prevent deletion of records with academic history
    |--------------------------------------------------------------------------
    |
    | We deliberately perform a conservative check here.
    |
    | Historical university records should normally be retained.
    |
    */

    if (
      student.status ===
      "GRADUATED"
    ) {
      return res.status(409).json({
        message:
          "Graduated student records cannot be permanently deleted. Use inactive/archive procedures instead.",
      });
    }

    await student.destroy();

    return res.status(200).json({
      message:
        "Student deleted successfully.",
    });
  } catch (error) {
    console.error(
      "Delete student error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete student.",
    });
  }
}


/*
|--------------------------------------------------------------------------
| EXPORTS
|--------------------------------------------------------------------------
*/

module.exports = {
  createStudent,
  getAllStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
};
