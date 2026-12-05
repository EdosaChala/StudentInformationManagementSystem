const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Course = sequelize.define(
  "Course",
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
    | Course Code
    |--------------------------------------------------------------------------
    |
    | Example:
    |   SE101
    |   SE102
    |
    */

    courseCode: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,

      validate: {
        notEmpty: {
          msg: "Course code is required.",
        },

        len: {
          args: [2, 30],
          msg:
            "Course code must be between 2 and 30 characters.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Course Name
    |--------------------------------------------------------------------------
    */

    courseName: {
      type: DataTypes.STRING(150),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Course name is required.",
        },

        len: {
          args: [2, 150],
          msg:
            "Course name must be between 2 and 150 characters.",
        },
      },
    },

    midExamWeight: { type: DataTypes.DECIMAL(5, 2), allowNull: true, validate: { min: 0, max: 100 } },
    quizWeight: { type: DataTypes.DECIMAL(5, 2), allowNull: true, validate: { min: 0, max: 100 } },
    finalExamWeight: { type: DataTypes.DECIMAL(5, 2), allowNull: true, validate: { min: 0, max: 100 } },
    labExamWeight: { type: DataTypes.DECIMAL(5, 2), allowNull: true, validate: { min: 0, max: 100 } },
    assignmentWeight: { type: DataTypes.DECIMAL(5, 2), allowNull: true, validate: { min: 0, max: 100 } },

    /*
    |--------------------------------------------------------------------------
    | Description
    |--------------------------------------------------------------------------
    */

    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Credit Hours
    |--------------------------------------------------------------------------
    |
    | Retained for compatibility with the existing SIMS database.
    |
    */

    creditHours: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg: "Credit hours must be a whole number.",
        },

        min: {
          args: [0],
          msg: "Credit hours cannot be negative.",
        },

        max: {
          args: [100],
          msg: "Credit hours cannot exceed 100.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Credit Points / CP
    |--------------------------------------------------------------------------
    |
    | CP on the university course slip.
    |
    | Example:
    |   CP = 5
    |
    | This remains the authoritative academic credit value used by
    | curriculum and graduation calculations.
    |
    */

    credits: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0,

      validate: {
        min: {
          args: [0],
          msg: "Course credits cannot be negative.",
        },

        max: {
          args: [100],
          msg: "Course credits cannot exceed 100.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Lecture Hours
    |--------------------------------------------------------------------------
    |
    | Lec. Hr from the course slip.
    |
    */

    lectureHours: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0,

      validate: {
        min: {
          args: [0],
          msg: "Lecture hours cannot be negative.",
        },

        max: {
          args: [100],
          msg: "Lecture hours cannot exceed 100.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Laboratory Hours
    |--------------------------------------------------------------------------
    |
    | Lab. Hr from the course slip.
    |
    */

    labHours: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0,

      validate: {
        min: {
          args: [0],
          msg: "Laboratory hours cannot be negative.",
        },

        max: {
          args: [100],
          msg: "Laboratory hours cannot exceed 100.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Tutorial Hours
    |--------------------------------------------------------------------------
    |
    | Tut. Hr from the course slip.
    |
    */

    tutorialHours: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0,

      validate: {
        min: {
          args: [0],
          msg: "Tutorial hours cannot be negative.",
        },

        max: {
          args: [100],
          msg: "Tutorial hours cannot exceed 100.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | HS Hours
    |--------------------------------------------------------------------------
    |
    | HS Hr from the course slip.
    |
    */

    hsHours: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 0,

      validate: {
        min: {
          args: [0],
          msg: "HS hours cannot be negative.",
        },

        max: {
          args: [100],
          msg: "HS hours cannot exceed 100.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Department ID
    |--------------------------------------------------------------------------
    |
    | AUTHORITATIVE department relationship.
    |
    | Course
    |    ↓
    | Department
    |
    | This is what the backend will use for:
    |
    | Department Head course management
    | Faculty course authorization
    | Course-slip generation
    | Department reports
    |
    | Nullable temporarily so existing courses can be migrated safely.
    |
    */

    departmentId: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg: "Department ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Department ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Legacy Department Name
    |--------------------------------------------------------------------------
    |
    | Kept for compatibility with the existing database/application.
    |
    | Do NOT use this field for authorization.
    |
    */

    department: {
      type: DataTypes.STRING(150),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Department name is required.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Semester
    |--------------------------------------------------------------------------
    |
    | Example:
    |
    |   SEMESTER_I
    |   SEMESTER_II
    |
    | The exact stored values can remain compatible with your
    | existing system because this is currently a STRING.
    |
    */

    semester: {
      type: DataTypes.STRING(50),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Semester is required.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Academic Year
    |--------------------------------------------------------------------------
    |
    | Example:
    |   2017
    |   2018
    |
    */

    academicYear: {
      type: DataTypes.STRING(20),
      allowNull: false,

      validate: {
        notEmpty: {
          msg: "Academic year is required.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Maximum Enrollment
    |--------------------------------------------------------------------------
    */

    maxEnrollment: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg:
            "Maximum enrollment must be a whole number.",
        },

        min: {
          args: [1],
          msg:
            "Maximum enrollment must be greater than zero.",
        },

        max: {
          args: [10000],
          msg:
            "Maximum enrollment cannot exceed 10000.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Faculty
    |--------------------------------------------------------------------------
    |
    | Retained as direct course-level faculty ownership.
    |
    | CourseSection.facultyId will later be the more precise
    | assignment when the same course is offered in multiple sections.
    |
    */

    facultyId: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg: "Faculty ID must be a valid integer.",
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
    | Course Category
    |--------------------------------------------------------------------------
    |
    | The course slip contains a Category column.
    |
    | Keep this as STRING initially because university course
    | category terminology may differ between programs.
    |
    | Examples:
    |
    |   Core Course
    |   Major Core
    |   Supportive Course
    |   General Course
    |   Elective
    |
    */

    category: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Course Option
    |--------------------------------------------------------------------------
    |
    | The course slip contains an Option column.
    |
    | Example:
    |
    |   Compulsory
    |   Elective
    |
    */

    option: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Course Remark
    |--------------------------------------------------------------------------
    |
    | The course slip contains a Remark column.
    |
    */

    remark: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Course Status
    |--------------------------------------------------------------------------
    */

    status: {
      type: DataTypes.ENUM(
        "ACTIVE",
        "INACTIVE"
      ),

      allowNull: false,

      defaultValue: "ACTIVE",
    },
  },

  {
    /*
    |--------------------------------------------------------------------------
    | Database
    |--------------------------------------------------------------------------
    */

    tableName: "courses",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    */

    indexes: [
      {
        name: "idx_courses_code",
        unique: true,
        fields: ["courseCode"],
      },

      {
        name: "idx_courses_department_id",
        fields: ["departmentId"],
      },

      {
        name: "idx_courses_department_name",
        fields: ["department"],
      },

      {
        name: "idx_courses_semester",
        fields: ["semester"],
      },

      {
        name: "idx_courses_academic_year",
        fields: ["academicYear"],
      },

      {
        name: "idx_courses_faculty_id",
        fields: ["facultyId"],
      },

      {
        name: "idx_courses_category",
        fields: ["category"],
      },

      {
        name: "idx_courses_status",
        fields: ["status"],
      },

      {
        name: "idx_courses_department_status",
        fields: [
          "departmentId",
          "status",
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
        ["courseCode", "ASC"],
      ],
    },

    /*
    |--------------------------------------------------------------------------
    | Useful Scopes
    |--------------------------------------------------------------------------
    */

    scopes: {
      active: {
        where: {
          status: "ACTIVE",
        },
      },

      inactive: {
        where: {
          status: "INACTIVE",
        },
      },

      byDepartment(departmentId) {
        return {
          where: {
            departmentId,
          },
        };
      },

      activeByDepartment(departmentId) {
        return {
          where: {
            departmentId,
            status: "ACTIVE",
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

      activeByFaculty(facultyId) {
        return {
          where: {
            facultyId,
            status: "ACTIVE",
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
      beforeValidate(course) {
        /*
        * Normalize course code.
        */

        if (
          typeof course.courseCode === "string"
        ) {
          course.courseCode =
            course.courseCode
              .trim()
              .toUpperCase();
        }

        /*
        * Normalize course title.
        */

        if (
          typeof course.courseName === "string"
        ) {
          course.courseName =
            course.courseName.trim();
        }

        /*
        * Normalize description.
        */

        if (
          typeof course.description === "string"
        ) {
          const description =
            course.description.trim();

          course.description =
            description || null;
        }

        /*
        * Normalize legacy department field.
        */

        if (
          typeof course.department === "string"
        ) {
          course.department =
            course.department.trim();
        }

        /*
        * Normalize semester.
        */

        if (
          typeof course.semester === "string"
        ) {
          course.semester =
            course.semester.trim();
        }

        /*
        * Normalize academic year.
        */

        if (
          typeof course.academicYear === "string"
        ) {
          course.academicYear =
            course.academicYear.trim();
        }

        /*
        * Normalize category.
        */

        if (
          typeof course.category === "string"
        ) {
          const category =
            course.category.trim();

          course.category =
            category || null;
        }

        /*
        * Normalize option.
        */

        if (
          typeof course.option === "string"
        ) {
          const option =
            course.option.trim();

          course.option =
            option || null;
        }

        /*
        * Normalize remark.
        */

        if (
          typeof course.remark === "string"
        ) {
          const remark =
            course.remark.trim();

          course.remark =
            remark || null;
        }
      },

      /*
      |--------------------------------------------------------------------------
      | Consistency Validation
      |--------------------------------------------------------------------------
      |
      | If departmentId is supplied, the textual department field
      | remains descriptive/legacy only.
      |
      | Authorization MUST use departmentId.
      |
      */

      beforeSave(course) {
        /*
        * Prevent negative workload.
        */

        const workloadFields = [
          "lectureHours",
          "labHours",
          "tutorialHours",
          "hsHours",
        ];

        for (const field of workloadFields) {
          const value =
            Number(course[field] || 0);

          if (value < 0) {
            throw new Error(
              `${field} cannot be negative.`
            );
          }
        }

        /*
        * Credits cannot be negative.
        */

        if (
          Number(course.credits || 0) < 0
        ) {
          throw new Error(
            "Course credits cannot be negative."
          );
        }
      },
    },
  }
);

module.exports = Course;
