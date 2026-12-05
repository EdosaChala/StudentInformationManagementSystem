const {
  Course,
  AcademicTerm,
  CourseSection,
  Enrollment,
  User,
} = require("../models");

const { Op } = require("sequelize");

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

function toPositiveInteger(value) {
  const number = Number(value);

  if (
    !Number.isInteger(number) ||
    number <= 0
  ) {
    return null;
  }

  return number;
}

function optionalPositiveInteger(value) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  return toPositiveInteger(value);
}

function validateTimeRange(
  startTime,
  endTime
) {
  if (!startTime || !endTime) {
    return null;
  }

  if (
    String(startTime) >= String(endTime)
  ) {
    return "End time must be later than start time.";
  }

  return null;
}

function buildFacultyName(faculty) {
  if (!faculty) {
    return null;
  }

  const firstName =
    faculty.firstName || "";

  const lastName =
    faculty.lastName || "";

  const fullName =
    `${firstName} ${lastName}`.trim();

  return (
    fullName ||
    faculty.name ||
    faculty.email ||
    `User #${faculty.id}`
  );
}

function buildCourseData(course) {
  if (!course) {
    return null;
  }

  return {
    id: course.id,

    courseCode:
      course.courseCode ||
      course.code ||
      null,

    courseName:
      course.courseName ||
      course.title ||
      course.name ||
      null,

    credits:
      course.credits ?? null,

    department:
      course.department || null,

    departmentId:
      course.departmentId ?? null,

    semester:
      course.semester || null,

    academicYear:
      course.academicYear ?? null,

    status:
      course.status || null,

    maxEnrollment:
      course.maxEnrollment ?? null,
  };
}

function buildTermData(term) {
  if (!term) {
    return null;
  }

  return {
    id: term.id,

    academicYear:
      term.academicYear,

    semester:
      term.semester,

    startDate:
      term.startDate,

    endDate:
      term.endDate,

    registrationStart:
      term.registrationStart,

    registrationEnd:
      term.registrationEnd,

    termStatus:
      term.termStatus,

    registrationStatus:
      term.registrationStatus,

    isCurrent:
      term.isCurrent,
  };
}

/*
|--------------------------------------------------------------------------
| AUTHENTICATED USER / DEPARTMENT HELPERS
|--------------------------------------------------------------------------
*/

/*
 * JWT contains only:
 *
 * id
 * email
 * role
 *
 * Therefore departmentId must be loaded from the database.
 */
async function getAuthenticatedUser(req) {
  if (!req.user?.id) {
    return null;
  }

  return User.findByPk(req.user.id, {
    attributes: [
      "id",
      "firstName",
      "lastName",
      "email",
      "role",
      "departmentId",
      "isActive",
    ],
  });
}

function isDepartmentHead(req) {
  return (
    String(req.user?.role || "")
      .trim()
      .toUpperCase() ===
    "DEPARTMENT_HEAD"
  );
}

/*
 * Returns the Department Head's department ID.
 *
 * For ADMIN and REGISTRAR this returns null because
 * they are not department-scoped.
 */
async function getDepartmentScope(req) {
  if (!isDepartmentHead(req)) {
    return {
      user: null,
      departmentId: null,
    };
  }

  const user =
    await getAuthenticatedUser(req);

  if (!user) {
    return {
      error:
        "Authenticated user was not found.",
    };
  }

  if (!user.isActive) {
    return {
      error:
        "Your user account is inactive.",
    };
  }

  if (!user.departmentId) {
    return {
      error:
        "Department Head is not assigned to a department.",
    };
  }

  return {
    user,
    departmentId:
      Number(user.departmentId),
  };
}

/*
|--------------------------------------------------------------------------
| VERIFY SECTION DEPARTMENT ACCESS
|--------------------------------------------------------------------------
|
| ADMIN / REGISTRAR:
|   Can access every section.
|
| DEPARTMENT_HEAD:
|   Can access only sections whose Course.departmentId
|   matches their own departmentId.
|--------------------------------------------------------------------------
*/

async function verifySectionDepartmentAccess(
  req,
  section
) {
  if (!isDepartmentHead(req)) {
    return {
      allowed: true,
    };
  }

  const scope =
    await getDepartmentScope(req);

  if (scope.error) {
    return {
      allowed: false,
      status: 403,
      message: scope.error,
    };
  }

  const course =
    await Course.findByPk(
      section.courseId,
      {
        attributes: [
          "id",
          "departmentId",
        ],
      }
    );

  if (!course) {
    return {
      allowed: false,
      status: 404,
      message:
        "The course associated with this section was not found.",
    };
  }

  if (
    Number(course.departmentId) !==
    Number(scope.departmentId)
  ) {
    return {
      allowed: false,
      status: 403,
      message:
        "You are not authorized to access a course section outside your department.",
    };
  }

  return {
    allowed: true,
    departmentId:
      scope.departmentId,
    course,
  };
}

/*
|--------------------------------------------------------------------------
| BUILD SECTION RESPONSE
|--------------------------------------------------------------------------
*/

async function buildSectionResponse(
  section
) {
  const [
    course,
    academicTerm,
    faculty,
    enrolledCount,
  ] = await Promise.all([
    Course.findByPk(section.courseId),

    AcademicTerm.findByPk(
      section.academicTermId
    ),

    section.facultyId
      ? User.findByPk(section.facultyId)
      : null,

    Enrollment.count({
      where: {
        courseSectionId: section.id,
        status: "ENROLLED",
      },
    }),
  ]);

  const capacity =
    Number(section.capacity) || 0;

  return {
    id: section.id,

    courseId:
      section.courseId,

    academicTermId:
      section.academicTermId,

    sectionCode:
      section.sectionCode,

    facultyId:
      section.facultyId,

    capacity,

    room:
      section.room,

    dayOfWeek:
      section.dayOfWeek,

    startTime:
      section.startTime,

    endTime:
      section.endTime,

    status:
      section.status,

    notes:
      section.notes,

    createdAt:
      section.createdAt,

    updatedAt:
      section.updatedAt,

    course:
      buildCourseData(course),

    academicTerm:
      buildTermData(academicTerm),

    faculty: faculty
      ? {
          id: faculty.id,

          name:
            buildFacultyName(faculty),

          firstName:
            faculty.firstName ||
            null,

          lastName:
            faculty.lastName ||
            null,

          email:
            faculty.email ||
            null,

          role:
            faculty.role ||
            null,

          isActive:
            faculty.isActive ?? null,

          status:
            faculty.status ||
            null,
        }
      : null,

    facultyName:
      buildFacultyName(faculty),

    enrolledCount,

    remainingSeats:
      Math.max(
        capacity -
          enrolledCount,
        0
      ),

    isFull:
      enrolledCount >=
      capacity,
  };
}

/*
|--------------------------------------------------------------------------
| VALIDATE COURSE / TERM / LECTURE
|--------------------------------------------------------------------------
*/

async function validateReferences({
  courseId,
  academicTermId,
  facultyId,
  departmentId,
}) {
  const course =
    await Course.findByPk(
      courseId
    );

  if (!course) {
    return {
      error:
        "Selected course was not found.",
    };
  }

  if (
    course.status &&
    course.status !== "ACTIVE"
  ) {
    return {
      error:
        "Only active courses can have course sections.",
    };
  }

  /*
   * Department authorization for Department Head.
   */
  if (
    departmentId !== null &&
    departmentId !== undefined
  ) {
    if (
      !course.departmentId ||
      Number(course.departmentId) !==
        Number(departmentId)
    ) {
      return {
        error:
          "You can only manage course sections belonging to your department.",
      };
    }
  }

  const academicTerm =
    await AcademicTerm.findByPk(
      academicTermId
    );

  if (!academicTerm) {
    return {
      error:
        "Selected academic term was not found.",
    };
  }

  /*
   * Faculty validation.
   */
  if (
    facultyId !== null &&
    facultyId !== undefined
  ) {
    const faculty =
      await User.findByPk(
        facultyId,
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

    if (!faculty) {
      return {
        error:
          "Selected faculty user was not found.",
      };
    }

    if (
      String(faculty.role)
        .trim()
        .toUpperCase() !==
      "LECTURE"
    ) {
      return {
        error:
          "Selected user must have the LECTURE role.",
      };
    }

    /*
     * User model uses isActive.
     */
    if (!faculty.isActive) {
      return {
        error:
          "Selected faculty account is not active.",
      };
    }

    /*
     * Faculty must belong to the same
     * department as the course.
     */
    if (
      course.departmentId &&
      Number(faculty.departmentId) !==
        Number(course.departmentId)
    ) {
      return {
        error:
          "Faculty member must belong to the same department as the course.",
      };
    }

    /*
     * Department Head gets an additional explicit
     * same-department check.
     */
    if (
      departmentId !== null &&
      departmentId !== undefined &&
      Number(faculty.departmentId) !==
        Number(departmentId)
    ) {
      return {
        error:
          "You can only assign faculty members from your department.",
      };
    }
  }

  return {
    course,
    academicTerm,
  };
}

/*
|--------------------------------------------------------------------------
| GET ALL COURSE SECTIONS
|--------------------------------------------------------------------------
*/

async function getCourseSections(
  req,
  res
) {
  try {
    /*
     * Determine department scope.
     */
    const scope =
      await getDepartmentScope(req);

    if (scope.error) {
      return res.status(403).json({
        success: false,
        message: scope.error,
      });
    }

    const where = {};

    if (req.query.courseId) {
      const courseId =
        toPositiveInteger(
          req.query.courseId
        );

      if (!courseId) {
        return res.status(400).json({
          message:
            "Invalid courseId.",
        });
      }

      where.courseId = courseId;
    }

    if (
      req.query.academicTermId
    ) {
      const academicTermId =
        toPositiveInteger(
          req.query.academicTermId
        );

      if (!academicTermId) {
        return res.status(400).json({
          message:
            "Invalid academicTermId.",
        });
      }

      where.academicTermId =
        academicTermId;
    }

    if (req.query.facultyId) {
      const facultyId =
        toPositiveInteger(
          req.query.facultyId
        );

      if (!facultyId) {
        return res.status(400).json({
          message:
            "Invalid facultyId.",
        });
      }

      where.facultyId =
        facultyId;
    }

    if (req.query.status) {
      const allowedStatuses = [
        "DRAFT",
        "OPEN",
        "CLOSED",
        "CANCELLED",
        "COMPLETED",
      ];

      if (
        !allowedStatuses.includes(
          req.query.status
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid section status.",
        });
      }

      where.status =
        req.query.status;
    }

    /*
     * First find sections using the existing filters.
     */
    let sections =
      await CourseSection.findAll({
        where,

        order: [
          ["academicTermId", "DESC"],
          ["courseId", "ASC"],
          ["sectionCode", "ASC"],
        ],
      });

    /*
     * Department Head:
     * filter sections through their Course.departmentId.
     *
     * This is intentionally performed server-side,
     * never trusting a departmentId from the client.
     */
    if (
      isDepartmentHead(req)
    ) {
      const departmentCourses =
        await Course.findAll({
          attributes: ["id"],
          where: {
            departmentId:
              scope.departmentId,
          },
        });

      const courseIds =
        departmentCourses.map(
          (course) =>
            Number(course.id)
        );

      sections =
        sections.filter(
          (section) =>
            courseIds.includes(
              Number(
                section.courseId
              )
            )
        );
    }

    const result =
      await Promise.all(
        sections.map(
          buildSectionResponse
        )
      );

    return res.json({
      sections: result,
      count: result.length,
    });
  } catch (error) {
    console.error(
      "GET COURSE SECTIONS FAILED"
    );

    console.error(
      "Name:",
      error.name
    );

    console.error(
      "Message:",
      error.message
    );

    console.error(
      "Original:",
      error.original?.message
    );

    console.error(
      "SQL:",
      error.sql
    );

    return res.status(500).json({
      message:
        "Failed to retrieve course sections.",
      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| GET ONE COURSE SECTION
|--------------------------------------------------------------------------
*/

async function getCourseSectionById(
  req,
  res
) {
  try {
    const id =
      toPositiveInteger(
        req.params.id
      );

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid course section ID.",
      });
    }

    const section =
      await CourseSection.findByPk(id);

    if (!section) {
      return res.status(404).json({
        message:
          "Course section not found.",
      });
    }

    /*
     * SECURITY:
     * Department Head can only access
     * their own department.
     */
    const access =
      await verifySectionDepartmentAccess(
        req,
        section
      );

    if (!access.allowed) {
      return res.status(
        access.status || 403
      ).json({
        success: false,
        message:
          access.message,
      });
    }

    const result =
      await buildSectionResponse(
        section
      );

    return res.json({
      section: result,
    });
  } catch (error) {
    console.error(
      "GET COURSE SECTION FAILED:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to retrieve course section.",
      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| CREATE
|--------------------------------------------------------------------------
*/

async function createCourseSection(
  req,
  res
) {
  try {
    /*
     * Determine Department Head scope.
     */
    const scope =
      await getDepartmentScope(req);

    if (scope.error) {
      return res.status(403).json({
        success: false,
        message: scope.error,
      });
    }

    const {
      courseId,
      academicTermId,
      sectionCode,
      facultyId,
      capacity,
      room,
      dayOfWeek,
      startTime,
      endTime,
      status,
      notes,
    } = req.body;

    const normalizedCourseId =
      toPositiveInteger(
        courseId
      );

    const normalizedAcademicTermId =
      toPositiveInteger(
        academicTermId
      );

    const normalizedFacultyId =
      optionalPositiveInteger(
        facultyId
      );

    if (!normalizedCourseId) {
      return res.status(400).json({
        message:
          "Valid courseId is required.",
      });
    }

    if (!normalizedAcademicTermId) {
      return res.status(400).json({
        message:
          "Valid academicTermId is required.",
      });
    }

    const cleanSectionCode =
      String(
        sectionCode || ""
      ).trim();

    if (!cleanSectionCode) {
      return res.status(400).json({
        message:
          "Section code is required.",
      });
    }

    const numericCapacity =
      capacity === undefined ||
      capacity === null ||
      capacity === ""
        ? 50
        : Number(capacity);

    if (
      !Number.isInteger(
        numericCapacity
      ) ||
      numericCapacity < 1 ||
      numericCapacity > 500
    ) {
      return res.status(400).json({
        message:
          "Capacity must be an integer between 1 and 500.",
      });
    }

    const references =
      await validateReferences({
        courseId:
          normalizedCourseId,

        academicTermId:
          normalizedAcademicTermId,

        facultyId:
          normalizedFacultyId,

        departmentId:
          scope.departmentId,
      });

    if (references.error) {
      return res.status(400).json({
        message:
          references.error,
      });
    }

    const duplicate =
      await CourseSection.findOne({
        where: {
          courseId:
            normalizedCourseId,

          academicTermId:
            normalizedAcademicTermId,

          sectionCode:
            cleanSectionCode,
        },
      });

    if (duplicate) {
      return res.status(409).json({
        message:
          "This section already exists for the selected course and academic term.",
      });
    }

    const timeError =
      validateTimeRange(
        startTime,
        endTime
      );

    if (timeError) {
      return res.status(400).json({
        message: timeError,
      });
    }

    const allowedStatuses = [
      "DRAFT",
      "OPEN",
      "CLOSED",
      "CANCELLED",
      "COMPLETED",
    ];

    const sectionStatus =
      status || "DRAFT";

    if (
      !allowedStatuses.includes(
        sectionStatus
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid section status.",
      });
    }

    if (
      sectionStatus === "OPEN" &&
      references.academicTerm
        .registrationStatus !==
        "OPEN"
    ) {
      return res.status(400).json({
        message:
          "The section cannot be OPEN because registration is not currently open.",
      });
    }

    const section =
      await CourseSection.create({
        courseId:
          normalizedCourseId,

        academicTermId:
          normalizedAcademicTermId,

        sectionCode:
          cleanSectionCode,

        facultyId:
          normalizedFacultyId,

        capacity:
          numericCapacity,

        room:
          room || null,

        dayOfWeek:
          dayOfWeek || null,

        startTime:
          startTime || null,

        endTime:
          endTime || null,

        status:
          sectionStatus,

        notes:
          notes || null,
      });

    const result =
      await buildSectionResponse(
        section
      );

    return res.status(201).json({
      message:
        "Course section created successfully.",

      section:
        result,
    });
  } catch (error) {
    console.error(
      "CREATE COURSE SECTION FAILED:",
      error
    );

    if (
      error.name ===
      "SequelizeUniqueConstraintError"
    ) {
      return res.status(409).json({
        message:
          "This section already exists for the selected course and academic term.",
      });
    }

    return res.status(500).json({
      message:
        "Failed to create course section.",
      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| UPDATE
|--------------------------------------------------------------------------
*/

async function updateCourseSection(
  req,
  res
) {
  try {
    const id =
      toPositiveInteger(
        req.params.id
      );

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid course section ID.",
      });
    }

    const section =
      await CourseSection.findByPk(id);

    if (!section) {
      return res.status(404).json({
        message:
          "Course section not found.",
      });
    }

    /*
     * SECURITY:
     * Department Head cannot update a section
     * outside their department.
     */
    const access =
      await verifySectionDepartmentAccess(
        req,
        section
      );

    if (!access.allowed) {
      return res.status(
        access.status || 403
      ).json({
        success: false,
        message:
          access.message,
      });
    }

    if (
      ["COMPLETED", "CANCELLED"].includes(
        section.status
      )
    ) {
      return res.status(400).json({
        message:
          "Completed or cancelled sections cannot be modified.",
      });
    }

    /*
     * Determine Department Head scope.
     */
    const scope =
      await getDepartmentScope(req);

    if (scope.error) {
      return res.status(403).json({
        success: false,
        message: scope.error,
      });
    }

    const {
      courseId,
      academicTermId,
      sectionCode,
      facultyId,
      capacity,
      room,
      dayOfWeek,
      startTime,
      endTime,
      status,
      notes,
    } = req.body;

    const newCourseId =
      courseId === undefined
        ? section.courseId
        : toPositiveInteger(
            courseId
          );

    const newAcademicTermId =
      academicTermId === undefined
        ? section.academicTermId
        : toPositiveInteger(
            academicTermId
          );

    const newFacultyId =
      facultyId === undefined
        ? section.facultyId
        : optionalPositiveInteger(
            facultyId
          );

    if (!newCourseId) {
      return res.status(400).json({
        message:
          "Invalid courseId.",
      });
    }

    if (!newAcademicTermId) {
      return res.status(400).json({
        message:
          "Invalid academicTermId.",
      });
    }

    /*
     * Validate new course, term and faculty.
     *
     * This also prevents a Department Head from
     * moving a section into another department.
     */
    const references =
      await validateReferences({
        courseId:
          newCourseId,

        academicTermId:
          newAcademicTermId,

        facultyId:
          newFacultyId,

        departmentId:
          scope.departmentId,
      });

    if (references.error) {
      return res.status(400).json({
        message:
          references.error,
      });
    }

    const newSectionCode =
      sectionCode === undefined
        ? section.sectionCode
        : String(
            sectionCode
          ).trim();

    if (!newSectionCode) {
      return res.status(400).json({
        message:
          "Section code cannot be empty.",
      });
    }

    const duplicate =
      await CourseSection.findOne({
        where: {
          courseId:
            newCourseId,

          academicTermId:
            newAcademicTermId,

          sectionCode:
            newSectionCode,

          id: {
            [Op.ne]: section.id,
          },
        },
      });

    if (duplicate) {
      return res.status(409).json({
        message:
          "Another section with this code already exists for the course and academic term.",
      });
    }

    const newCapacity =
      capacity === undefined
        ? Number(section.capacity)
        : Number(capacity);

    if (
      !Number.isInteger(
        newCapacity
      ) ||
      newCapacity < 1 ||
      newCapacity > 500
    ) {
      return res.status(400).json({
        message:
          "Capacity must be an integer between 1 and 500.",
      });
    }

    const enrolledCount =
      await Enrollment.count({
        where: {
          courseSectionId:
            section.id,

          status:
            "ENROLLED",
        },
      });

    if (
      newCapacity <
      enrolledCount
    ) {
      return res.status(400).json({
        message:
          `Capacity cannot be lower than the current enrolled count (${enrolledCount}).`,
      });
    }

    const newStartTime =
      startTime === undefined
        ? section.startTime
        : startTime;

    const newEndTime =
      endTime === undefined
        ? section.endTime
        : endTime;

    const timeError =
      validateTimeRange(
        newStartTime,
        newEndTime
      );

    if (timeError) {
      return res.status(400).json({
        message: timeError,
      });
    }

    const allowedStatuses = [
      "DRAFT",
      "OPEN",
      "CLOSED",
      "CANCELLED",
      "COMPLETED",
    ];

    const newStatus =
      status === undefined
        ? section.status
        : status;

    if (
      !allowedStatuses.includes(
        newStatus
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid section status.",
      });
    }

    if (
      newStatus === "OPEN" &&
      references.academicTerm
        .registrationStatus !==
        "OPEN"
    ) {
      return res.status(400).json({
        message:
          "The section cannot be OPEN because registration is not currently open.",
      });
    }

    await section.update({
      courseId:
        newCourseId,

      academicTermId:
        newAcademicTermId,

      sectionCode:
        newSectionCode,

      facultyId:
        newFacultyId,

      capacity:
        newCapacity,

      room:
        room === undefined
          ? section.room
          : room || null,

      dayOfWeek:
        dayOfWeek === undefined
          ? section.dayOfWeek
          : dayOfWeek || null,

      startTime:
        newStartTime || null,

      endTime:
        newEndTime || null,

      status:
        newStatus,

      notes:
        notes === undefined
          ? section.notes
          : notes || null,
    });

    const result =
      await buildSectionResponse(
        section
      );

    return res.json({
      message:
        "Course section updated successfully.",

      section:
        result,
    });
  } catch (error) {
    console.error(
      "UPDATE COURSE SECTION FAILED:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update course section.",
      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| DELETE
|--------------------------------------------------------------------------
*/

async function deleteCourseSection(
  req,
  res
) {
  try {
    const id =
      toPositiveInteger(
        req.params.id
      );

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid course section ID.",
      });
    }

    const section =
      await CourseSection.findByPk(id);

    if (!section) {
      return res.status(404).json({
        message:
          "Course section not found.",
      });
    }

    /*
     * SECURITY:
     * Department Head can delete only their
     * department's section.
     */
    const access =
      await verifySectionDepartmentAccess(
        req,
        section
      );

    if (!access.allowed) {
      return res.status(
        access.status || 403
      ).json({
        success: false,
        message:
          access.message,
      });
    }

    if (
      section.status !== "DRAFT"
    ) {
      return res.status(400).json({
        message:
          "Only DRAFT sections can be deleted.",
      });
    }

    const enrollmentCount =
      await Enrollment.count({
        where: {
          courseSectionId:
            section.id,
        },
      });

    if (enrollmentCount > 0) {
      return res.status(400).json({
        message:
          "This section cannot be deleted because enrollments are linked to it.",
      });
    }

    await section.destroy();

    return res.json({
      message:
        "Course section deleted successfully.",
    });
  } catch (error) {
    console.error(
      "DELETE COURSE SECTION FAILED:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete course section.",
      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| OPEN
|--------------------------------------------------------------------------
*/

async function openCourseSection(
  req,
  res
) {
  try {
    const id =
      toPositiveInteger(
        req.params.id
      );

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid course section ID.",
      });
    }

    const section =
      await CourseSection.findByPk(id);

    if (!section) {
      return res.status(404).json({
        message:
          "Course section not found.",
      });
    }

    /*
     * SECURITY:
     * Department Head can open only their
     * department's section.
     */
    const access =
      await verifySectionDepartmentAccess(
        req,
        section
      );

    if (!access.allowed) {
      return res.status(
        access.status || 403
      ).json({
        success: false,
        message:
          access.message,
      });
    }

    const term =
      await AcademicTerm.findByPk(
        section.academicTermId
      );

    if (!term) {
      return res.status(400).json({
        message:
          "Academic term was not found.",
      });
    }

    if (
      term.registrationStatus !==
      "OPEN"
    ) {
      return res.status(400).json({
        message:
          "Registration is not open for this academic term.",
      });
    }

    const enrolledCount =
      await Enrollment.count({
        where: {
          courseSectionId:
            section.id,

          status:
            "ENROLLED",
        },
      });

    if (
      enrolledCount >=
      Number(section.capacity)
    ) {
      return res.status(400).json({
        message:
          "This section is already full.",
      });
    }

    await section.update({
      status: "OPEN",
    });

    const result =
      await buildSectionResponse(
        section
      );

    return res.json({
      message:
        "Course section opened successfully.",

      section:
        result,
    });
  } catch (error) {
    console.error(
      "OPEN COURSE SECTION FAILED:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to open course section.",
      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| CLOSE
|--------------------------------------------------------------------------
*/

async function closeCourseSection(
  req,
  res
) {
  try {
    const id =
      toPositiveInteger(
        req.params.id
      );

    if (!id) {
      return res.status(400).json({
        message:
          "Invalid course section ID.",
      });
    }

    const section =
      await CourseSection.findByPk(id);

    if (!section) {
      return res.status(404).json({
        message:
          "Course section not found.",
      });
    }

    /*
     * SECURITY:
     * Department Head can close only their
     * department's section.
     */
    const access =
      await verifySectionDepartmentAccess(
        req,
        section
      );

    if (!access.allowed) {
      return res.status(
        access.status || 403
      ).json({
        success: false,
        message:
          access.message,
      });
    }

    if (
      section.status !== "OPEN"
    ) {
      return res.status(400).json({
        message:
          "Only OPEN sections can be closed.",
      });
    }

    await section.update({
      status: "CLOSED",
    });

    const result =
      await buildSectionResponse(
        section
      );

    return res.json({
      message:
        "Course section closed successfully.",

      section:
        result,
    });
  } catch (error) {
    console.error(
      "CLOSE COURSE SECTION FAILED:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to close course section.",
      error:
        error.original?.message ||
        error.message,
    });
  }
}

/*
|--------------------------------------------------------------------------
| EXPORTS
|--------------------------------------------------------------------------
*/

module.exports = {
  getCourseSections,
  getCourseSectionById,
  createCourseSection,
  updateCourseSection,
  deleteCourseSection,
  openCourseSection,
  closeCourseSection,
};