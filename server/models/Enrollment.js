const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Enrollment = sequelize.define(
  "Enrollment",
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
    | Student
    |--------------------------------------------------------------------------
    |
    | The student who is registered for the course.
    |
    */

    studentId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg:
            "Student ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Student ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Course
    |--------------------------------------------------------------------------
    |
    | Kept directly on Enrollment for compatibility and reporting.
    |
    | The course should also match the selected CourseSection.courseId.
    |
    */

    courseId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg:
            "Course ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Course ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Course Section
    |--------------------------------------------------------------------------
    |
    | A section identifies the actual course offering.
    |
    | CourseSection
    |   ├── Course
    |   ├── Academic Term
    |   └── Faculty
    |
    | Kept nullable temporarily so existing records are not broken.
    |
    */

    courseSectionId: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg:
            "Course section ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Course section ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Semester
    |--------------------------------------------------------------------------
    |
    | Semester in which this enrollment belongs.
    |
    | This should normally match:
    |
    | CourseSection → AcademicTerm.semester
    |
    */

    semester: {
      type: DataTypes.ENUM(
        "I",
        "II"
      ),

      allowNull: false,
    },

    /*
    |--------------------------------------------------------------------------
    | Year of Study
    |--------------------------------------------------------------------------
    |
    | IMPORTANT:
    |
    | This is NOT the academic calendar year.
    |
    | Examples:
    |
    |   1 = First Year
    |   2 = Second Year
    |   3 = Third Year
    |   4 = Fourth Year
    |
    | This is what the Department Head uses when generating
    | course slips for students of a particular year.
    |
    */

    year: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg:
            "Year of study must be a whole number.",
        },

        min: {
          args: [1],
          msg:
            "Year of study must be at least 1.",
        },

        max: {
          args: [10],
          msg:
            "Year of study cannot exceed 10.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Enrollment Status
    |--------------------------------------------------------------------------
    |
    | ENROLLED
    |   Student is currently registered.
    |
    | DROPPED
    |   Student dropped the course.
    |
    | COMPLETED
    |   Academic course is completed.
    |
    | WITHDRAWN
    |   Student withdrew according to university policy.
    |
    */

    status: {
      type: DataTypes.ENUM(
        "ENROLLED",
        "DROPPED",
        "COMPLETED",
        "WITHDRAWN"
      ),

      allowNull: false,

      defaultValue: "ENROLLED",
    },

    /*
    |--------------------------------------------------------------------------
    | Enrollment Date
    |--------------------------------------------------------------------------
    */

    enrollmentDate: {
      type: DataTypes.DATEONLY,

      allowNull: false,

      defaultValue:
        DataTypes.NOW,
    },

    /*
    |--------------------------------------------------------------------------
    | Late Registration
    |--------------------------------------------------------------------------
    |
    | isLateRegistration: true if the student registered after registrationEnd
    | daysLate: number of days past the deadline
    | penaltyAmount: calculated penalty in ETB (100 ETB per day late)
    | penaltyStatus: UNPAID | PAID | WAIVED
    |
    */

    isLateRegistration: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    daysLate: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },

    penaltyAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },

    penaltyStatus: {
      type: DataTypes.ENUM(
        "UNPAID",
        "PAID",
        "WAIVED"
      ),
      allowNull: false,
      defaultValue: "UNPAID",
    },
  },

  {
    /*
    |--------------------------------------------------------------------------
    | Database Table
    |--------------------------------------------------------------------------
    */

    tableName: "enrollments",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    */

    indexes: [
      /*
      * Student academic load lookup.
      */

      {
        name:
          "idx_enrollments_student_year_semester",

        fields: [
          "studentId",
          "year",
          "semester",
        ],
      },

      /*
      * Section lookup.
      */

      {
        name:
          "idx_enrollments_section",

        fields: [
          "courseSectionId",
        ],
      },

      /*
      * Student + course lookup.
      */

      {
        name:
          "idx_enrollments_student_course",

        fields: [
          "studentId",
          "courseId",
        ],
      },

      /*
      * Course registration lookup.
      */

      {
        name:
          "idx_enrollments_course_status",

        fields: [
          "courseId",
          "status",
        ],
      },

      /*
      * Status lookup.
      */

      {
        name:
          "idx_enrollments_status",

        fields: [
          "status",
        ],
      },

      /*
      * Frequently used academic lookup.
      */

      {
        name:
          "idx_enrollments_student_course_year_semester",

        fields: [
          "studentId",
          "courseId",
          "year",
          "semester",
        ],
      },

      /*
      * Department Head / Faculty reporting can use
      * the section and student relationship.
      */

      {
        name:
          "idx_enrollments_section_student",

        fields: [
          "courseSectionId",
          "studentId",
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
        ["createdAt", "DESC"],
      ],
    },

    /*
    |--------------------------------------------------------------------------
    | Useful Scopes
    |--------------------------------------------------------------------------
    */

    scopes: {
      enrolled: {
        where: {
          status: "ENROLLED",
        },
      },

      dropped: {
        where: {
          status: "DROPPED",
        },
      },

      completed: {
        where: {
          status: "COMPLETED",
        },
      },

      withdrawn: {
        where: {
          status: "WITHDRAWN",
        },
      },

      byStudent(studentId) {
        return {
          where: {
            studentId,
          },
        };
      },

      byCourse(courseId) {
        return {
          where: {
            courseId,
          },
        };
      },

      bySection(courseSectionId) {
        return {
          where: {
            courseSectionId,
          },
        };
      },

      byYearOfStudy(year) {
        return {
          where: {
            year,
          },
        };
      },

      bySemester(semester) {
        return {
          where: {
            semester,
          },
        };
      },

      studentAcademicLoad(
        studentId,
        year,
        semester
      ) {
        return {
          where: {
            studentId,
            year,
            semester,
          },
        };
      },

      activeForStudent(
        studentId,
        year,
        semester
      ) {
        return {
          where: {
            studentId,
            year,
            semester,
            status: "ENROLLED",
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
      beforeValidate(enrollment) {
        /*
        * Normalize semester.
        */

        if (
          typeof enrollment.semester ===
          "string"
        ) {
          enrollment.semester =
            enrollment.semester
              .trim()
              .toUpperCase();
        }
      },

      beforeSave(enrollment) {
        /*
        |--------------------------------------------------------------------------
        | Year of Study Validation
        |--------------------------------------------------------------------------
        */

        const year =
          Number(enrollment.year);

        if (
          !Number.isInteger(year) ||
          year < 1
        ) {
          throw new Error(
            "Enrollment year must be a valid year of study."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Student/Course Values
        |--------------------------------------------------------------------------
        */

        if (
          !Number.isInteger(
            Number(enrollment.studentId)
          ) ||
          Number(enrollment.studentId) <= 0
        ) {
          throw new Error(
            "A valid student is required for enrollment."
          );
        }

        if (
          !Number.isInteger(
            Number(enrollment.courseId)
          ) ||
          Number(enrollment.courseId) <= 0
        ) {
          throw new Error(
            "A valid course is required for enrollment."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Section Requirement for Production Workflow
        |--------------------------------------------------------------------------
        |
        | We deliberately do not reject a null courseSectionId here because
        | your existing database contains older enrollment records that may
        | not have a section.
        |
        | The new registration controller will require a section for
        | all new registrations.
        |
        |--------------------------------------------------------------------------
        */
      },
    },
  }
);

module.exports = Enrollment;