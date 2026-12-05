const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CourseSection = sequelize.define(
  "CourseSection",
  {
    /*
    |--------------------------------------------------------------------------
    | Primary Key
    |--------------------------------------------------------------------------
    */

    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Course
    |--------------------------------------------------------------------------
    |
    | CourseSection
    |      ↓
    | Course
    |
    | The course itself contains the authoritative departmentId.
    |
    */

    courseId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg: "Course ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg: "Course ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Academic Term
    |--------------------------------------------------------------------------
    |
    | Example:
    |
    | Academic Year: 2018
    | Semester: I
    |
    */

    academicTermId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg:
            "Academic term ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Academic term ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Section Code
    |--------------------------------------------------------------------------
    |
    | Examples:
    |
    | A
    | B
    | C
    | SE-A
    |
    */

    sectionCode: {
      type: DataTypes.STRING(30),
      allowNull: false,

      validate: {
        notEmpty: {
          msg:
            "Course section code is required.",
        },

        len: {
          args: [1, 30],
          msg:
            "Section code must be between 1 and 30 characters.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Faculty
    |--------------------------------------------------------------------------
    |
    | Faculty assigned to this particular course section.
    |
    | IMPORTANT:
    |
    | Authorization will later verify:
    |
    |   faculty.role === LECTURE
    |   faculty.departmentId === course.departmentId
    |
    | The frontend cannot be trusted for this.
    |
    */

    facultyId: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg:
            "Faculty ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Faculty ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Section Capacity
    |--------------------------------------------------------------------------
    */

    capacity: {
      type: DataTypes.INTEGER,
      allowNull: false,

      defaultValue: 50,

      validate: {
        isInt: {
          msg:
            "Section capacity must be a whole number.",
        },

        min: {
          args: [1],
          msg:
            "Section capacity must be at least 1.",
        },

        max: {
          args: [500],
          msg:
            "Section capacity cannot exceed 500.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Classroom
    |--------------------------------------------------------------------------
    */

    room: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Weekly Schedule
    |--------------------------------------------------------------------------
    */

    dayOfWeek: {
      type: DataTypes.ENUM(
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "FRIDAY",
        "SATURDAY"
      ),

      allowNull: true,
    },

    startTime: {
      type: DataTypes.TIME,
      allowNull: true,
    },

    endTime: {
      type: DataTypes.TIME,
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Section Status
    |--------------------------------------------------------------------------
    |
    | DRAFT
    |   Section is being prepared.
    |
    | OPEN
    |   Students may be registered/enrolled.
    |
    | CLOSED
    |   Registration is closed.
    |
    | CANCELLED
    |   Section was cancelled.
    |
    | COMPLETED
    |   Academic delivery is complete.
    |
    */

    status: {
      type: DataTypes.ENUM(
        "DRAFT",
        "OPEN",
        "CLOSED",
        "CANCELLED",
        "COMPLETED"
      ),

      allowNull: false,

      defaultValue: "DRAFT",
    },

    /*
    |--------------------------------------------------------------------------
    | Administrative Notes
    |--------------------------------------------------------------------------
    */

    notes: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
  },

  {
    /*
    |--------------------------------------------------------------------------
    | Database Table
    |--------------------------------------------------------------------------
    */

    tableName: "course_sections",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    */

    indexes: [
      /*
      * One section code per course and academic term.
      */

      {
        name:
          "idx_course_sections_unique_section",

        unique: true,

        fields: [
          "courseId",
          "academicTermId",
          "sectionCode",
        ],
      },

      /*
      * Course filtering.
      */

      {
        name:
          "idx_course_sections_course",

        fields: ["courseId"],
      },

      /*
      * Academic-term filtering.
      */

      {
        name:
          "idx_course_sections_term",

        fields: ["academicTermId"],
      },

      /*
      * Faculty workload and teaching queries.
      */

      {
        name:
          "idx_course_sections_faculty",

        fields: ["facultyId"],
      },

      /*
      * Section status.
      */

      {
        name:
          "idx_course_sections_status",

        fields: ["status"],
      },

      /*
      * Useful faculty/status query.
      */

      {
        name:
          "idx_course_sections_faculty_status",

        fields: [
          "facultyId",
          "status",
        ],
      },

      /*
      * Useful course/term lookup.
      */

      {
        name:
          "idx_course_sections_course_term",

        fields: [
          "courseId",
          "academicTermId",
        ],
      },
    ],

    /*
    |--------------------------------------------------------------------------
    | Default Scope
    |--------------------------------------------------------------------------
    */

    defaultScope: {
      order: [
        ["sectionCode", "ASC"],
      ],
    },

    /*
    |--------------------------------------------------------------------------
    | Useful Scopes
    |--------------------------------------------------------------------------
    */

    scopes: {
      draft: {
        where: {
          status: "DRAFT",
        },
      },

      open: {
        where: {
          status: "OPEN",
        },
      },

      closed: {
        where: {
          status: "CLOSED",
        },
      },

      completed: {
        where: {
          status: "COMPLETED",
        },
      },

      byCourse(courseId) {
        return {
          where: {
            courseId,
          },
        };
      },

      byTerm(academicTermId) {
        return {
          where: {
            academicTermId,
          },
        };
      },

      byFaculty(facultyId) {
        return {
          where: {
            facultyId,
          },
        };
      },

      openByFaculty(facultyId) {
        return {
          where: {
            facultyId,
            status: "OPEN",
          },
        };
      },

      completedByFaculty(facultyId) {
        return {
          where: {
            facultyId,
            status: "COMPLETED",
          },
        };
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Hooks
    |--------------------------------------------------------------------------
    */

    hooks: {
      beforeValidate(section) {
        /*
        * Normalize section code.
        */

        if (
          typeof section.sectionCode === "string"
        ) {
          section.sectionCode =
            section.sectionCode
              .trim()
              .toUpperCase();
        }

        /*
        * Normalize room.
        */

        if (
          typeof section.room === "string"
        ) {
          const room =
            section.room.trim();

          section.room =
            room || null;
        }

        /*
        * Normalize notes.
        */

        if (
          typeof section.notes === "string"
        ) {
          const notes =
            section.notes.trim();

          section.notes =
            notes || null;
        }
      },

      beforeSave(section) {
        /*
        |--------------------------------------------------------------------------
        | Schedule Validation
        |--------------------------------------------------------------------------
        |
        | If both times exist, end time must be after start time.
        |
        */

        if (
          section.startTime &&
          section.endTime
        ) {
          const start =
            String(section.startTime);

          const end =
            String(section.endTime);

          if (end <= start) {
            throw new Error(
              "Course section end time must be later than start time."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | Capacity Validation
        |--------------------------------------------------------------------------
        */

        if (
          Number(section.capacity) <= 0
        ) {
          throw new Error(
            "Course section capacity must be greater than zero."
          );
        }
      },
    },
  }
);

module.exports = CourseSection;