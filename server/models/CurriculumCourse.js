const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CurriculumCourse = sequelize.define(
  "CurriculumCourse",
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
    | Curriculum
    |--------------------------------------------------------------------------
    |
    | CurriculumCourse connects a curriculum to a course.
    |
    | Curriculum
    |      ↓
    | CurriculumCourse
    |      ↓
    | Course
    |
    */

    curriculumId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg:
            "Curriculum ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Curriculum ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Course
    |--------------------------------------------------------------------------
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
    | Year of Study
    |--------------------------------------------------------------------------
    |
    | This is NOT the academic calendar year.
    |
    | Examples:
    |
    | 1 = First Year
    | 2 = Second Year
    | 3 = Third Year
    | 4 = Fourth Year
    |
    | This value is critical for Department Head course-slip
    | generation.
    |
    */

    yearLevel: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg:
            "Year level must be a whole number.",
        },

        min: {
          args: [1],
          msg:
            "Year level must be at least 1.",
        },

        max: {
          args: [10],
          msg:
            "Year level cannot exceed 10.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Semester
    |--------------------------------------------------------------------------
    |
    | Course is planned for:
    |
    | Semester I
    | Semester II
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
    | Course Category
    |--------------------------------------------------------------------------
    |
    | Curriculum-level classification.
    |
    | This is separate from the general Course.category field because
    | the same course can conceptually have different roles in
    | different curricula.
    |
    */

    courseCategory: {
      type: DataTypes.ENUM(
        "MAJOR",
        "MINOR",
        "GENERAL",
        "ELECTIVE",
        "SUPPORTING",
        "CORE"
      ),

      allowNull: false,

      defaultValue: "CORE",
    },

    /*
    |--------------------------------------------------------------------------
    | Required / Optional
    |--------------------------------------------------------------------------
    |
    | true  = required course
    | false = optional/elective course
    |
    */

    isRequired: {
      type: DataTypes.BOOLEAN,
      allowNull: false,

      defaultValue: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Sequence Number
    |--------------------------------------------------------------------------
    |
    | Controls the display order on a course slip.
    |
    | Example:
    |
    | 1
    | 2
    | 3
    | ...
    |
    */

    sequenceNo: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg:
            "Sequence number must be a whole number.",
        },

        min: {
          args: [1],
          msg:
            "Sequence number must be at least 1.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Notes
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
    | Database
    |--------------------------------------------------------------------------
    */

    tableName:
      "curriculum_courses",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    */

    indexes: [
      /*
      * A course should not be attached twice to the same
      * curriculum.
      */

      {
        name:
          "idx_curriculum_courses_unique_course",

        unique: true,

        fields: [
          "curriculumId",
          "courseId",
        ],
      },

      /*
      * Curriculum lookup.
      */

      {
        name:
          "idx_curriculum_courses_curriculum",

        fields: [
          "curriculumId",
        ],
      },

      /*
      * Course lookup.
      */

      {
        name:
          "idx_curriculum_courses_course",

        fields: [
          "courseId",
        ],
      },

      /*
      * Exact course-slip selection.
      *
      * Department Head needs:
      *
      * curriculum
      * + year of study
      * + semester
      *
      */

      {
        name:
          "idx_curriculum_courses_year_semester",

        fields: [
          "curriculumId",
          "yearLevel",
          "semester",
        ],
      },

      /*
      * Required/elective filtering.
      */

      {
        name:
          "idx_curriculum_courses_required",

        fields: [
          "curriculumId",
          "isRequired",
        ],
      },

      /*
      * Category filtering.
      */

      {
        name:
          "idx_curriculum_courses_category",

        fields: [
          "curriculumId",
          "courseCategory",
        ],
      },

      /*
      * Ordering within a curriculum.
      */

      {
        name:
          "idx_curriculum_courses_sequence",

        fields: [
          "curriculumId",
          "yearLevel",
          "semester",
          "sequenceNo",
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

        [
          "id",
          "ASC",
        ],
      ],
    },

    /*
    |--------------------------------------------------------------------------
    | Useful Scopes
    |--------------------------------------------------------------------------
    */

    scopes: {
      required: {
        where: {
          isRequired: true,
        },
      },

      optional: {
        where: {
          isRequired: false,
        },
      },

      byCurriculum(
        curriculumId
      ) {
        return {
          where: {
            curriculumId,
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

      byYearLevel(yearLevel) {
        return {
          where: {
            yearLevel,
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

      byCurriculumYearSemester(
        curriculumId,
        yearLevel,
        semester
      ) {
        return {
          where: {
            curriculumId,
            yearLevel,
            semester,
          },
        };
      },

      requiredByCurriculumYearSemester(
        curriculumId,
        yearLevel,
        semester
      ) {
        return {
          where: {
            curriculumId,
            yearLevel,
            semester,
            isRequired: true,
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
      beforeValidate(
        curriculumCourse
      ) {
        /*
        * Normalize semester.
        */

        if (
          typeof curriculumCourse.semester ===
          "string"
        ) {
          curriculumCourse.semester =
            curriculumCourse.semester
              .trim()
              .toUpperCase();
        }

        /*
        * Normalize notes.
        */

        if (
          typeof curriculumCourse.notes ===
          "string"
        ) {
          const notes =
            curriculumCourse.notes.trim();

          curriculumCourse.notes =
            notes || null;
        }

        /*
        * Normalize category.
        */

        if (
          typeof curriculumCourse.courseCategory ===
          "string"
        ) {
          curriculumCourse.courseCategory =
            curriculumCourse.courseCategory
              .trim()
              .toUpperCase();
        }
      },

      beforeSave(
        curriculumCourse
      ) {
        /*
        |--------------------------------------------------------------------------
        | Validate Year Level
        |--------------------------------------------------------------------------
        */

        const yearLevel =
          Number(
            curriculumCourse.yearLevel
          );

        if (
          !Number.isInteger(
            yearLevel
          ) ||
          yearLevel < 1
        ) {
          throw new Error(
            "Year level must be a valid year of study."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Validate Curriculum
        |--------------------------------------------------------------------------
        */

        if (
          !Number.isInteger(
            Number(
              curriculumCourse.curriculumId
            )
          ) ||
          Number(
            curriculumCourse.curriculumId
          ) <= 0
        ) {
          throw new Error(
            "A valid curriculum is required."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Validate Course
        |--------------------------------------------------------------------------
        */

        if (
          !Number.isInteger(
            Number(
              curriculumCourse.courseId
            )
          ) ||
          Number(
            curriculumCourse.courseId
          ) <= 0
        ) {
          throw new Error(
            "A valid course is required."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Required / Optional
        |--------------------------------------------------------------------------
        |
        | Explicit Boolean validation.
        |
        */

        if (
          typeof curriculumCourse.isRequired !==
          "boolean"
        ) {
          throw new Error(
            "isRequired must be true or false."
          );
        }
      },
    },
  }
);

module.exports = CurriculumCourse;