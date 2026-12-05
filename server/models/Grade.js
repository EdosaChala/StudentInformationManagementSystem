const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Grade = sequelize.define(
  "Grade",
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
    | Enrollment
    |--------------------------------------------------------------------------
    |
    | One enrollment has one official/current grade record.
    |
    */

    enrollmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,

      validate: {
        isInt: {
          msg:
            "Enrollment ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Enrollment ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Final Numeric Score
    |--------------------------------------------------------------------------
    |
    | Final calculated score from all assessment components.
    |
    | Example:
    |
    | Quiz       = 10
    | Mid Exam   = 20
    | Lab        = 20
    | Final Exam = 50
    | ----------------
    | Total      = 100
    |
    | The assessment workflow will ensure that the component
    | weights add up to exactly 100%.
    |
    */

    totalScore: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,

      validate: {
        min: {
          args: [0],
          msg:
            "Total score cannot be less than 0.",
        },

        max: {
          args: [100],
          msg:
            "Total score cannot be greater than 100.",
        },
      },
    },

    midExam: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },

    quiz: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },

    finalExam: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },

    labExam: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },
    assignment: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },
    midExamWeight: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },
    quizWeight: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },
    finalExamWeight: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },
    labExamWeight: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },
    assignmentWeight: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
      validate: { min: 0, max: 100 },
    },

    /*
    |--------------------------------------------------------------------------
    | Letter Grade
    |--------------------------------------------------------------------------
    |
    | The final letter grade calculated from totalScore.
    |
    | It may be null while the faculty member is still
    | preparing a draft.
    |
    */

    letterGrade: {
      type: DataTypes.ENUM(
        "A+",
        "A",
        "A-",
        "B+",
        "B",
        "B-",
        "C+",
        "C",
        "C-",
        "D",
        "F"
      ),

      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Grade Point
    |--------------------------------------------------------------------------
    |
    | Final GPA value associated with the letter grade.
    |
    */

    gradePoints: {
      type: DataTypes.DECIMAL(3, 2),
      allowNull: true,

      validate: {
        min: {
          args: [0],
          msg:
            "Grade points cannot be negative.",
        },

        max: {
          args: [4],
          msg:
            "Grade points cannot be greater than 4.00.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Grade Workflow Status
    |--------------------------------------------------------------------------
    |
    | DRAFT
    |   Faculty is still entering/editing assessment marks.
    |
    | PUBLISHED
    |   Faculty has finalized the grade.
    |
    | SENT_TO_DEPARTMENT_HEAD
    |   Faculty has submitted the published grade for review.
    |
    | RETURNED
    |   Department Head sent the grade back to the faculty.
    |
    | APPROVED
    |   Department Head approved the grade.
    |
    | After APPROVED, the academic record becomes official and
    | the normal faculty workflow must not modify it directly.
    |
    */

    gradeStatus: {
      type: DataTypes.ENUM(
        "DRAFT",
        "PUBLISHED",
        "SENT_TO_DEPARTMENT_HEAD",
        "RETURNED",
        "APPROVED"
      ),

      allowNull: false,

      defaultValue: "DRAFT",
    },

    /*
    |--------------------------------------------------------------------------
    | Date Awarded
    |--------------------------------------------------------------------------
    |
    | Official date on which the final grade is awarded.
    |
    | This remains nullable until the grade is approved.
    |
    */

    dateAwarded: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Faculty
    |--------------------------------------------------------------------------
    |
    | Faculty member responsible for entering/publishing
    | the grade.
    |
    */

    facultyId: {
      type: DataTypes.INTEGER,
      allowNull: false,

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
    | Published Timestamp
    |--------------------------------------------------------------------------
    */

    publishedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Department Head Submission Timestamp
    |--------------------------------------------------------------------------
    */

    sentToDepartmentHeadAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Department Head Reviewer
    |--------------------------------------------------------------------------
    |
    | User ID of the Department Head who reviews the grade.
    |
    */

    reviewedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,

      validate: {
        isInt: {
          msg:
            "Reviewer ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Reviewer ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Review Timestamp
    |--------------------------------------------------------------------------
    */

    reviewedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Department Head Review Comment
    |--------------------------------------------------------------------------
    |
    | Used particularly when a grade is returned to faculty.
    |
    */

    reviewComment: {
      type: DataTypes.STRING(1000),
      allowNull: true,
    },
  },

  {
    /*
    |--------------------------------------------------------------------------
    | Database Table
    |--------------------------------------------------------------------------
    */

    tableName: "grades",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    */

    indexes: [
      /*
      * Enrollment → Grade.
      */

      {
        name:
          "idx_grades_enrollment",

        unique: true,

        fields: [
          "enrollmentId",
        ],
      },

      /*
      * Faculty grade workload.
      */

      {
        name:
          "idx_grades_faculty",

        fields: [
          "facultyId",
        ],
      },

      /*
      * Faculty + workflow status.
      */

      {
        name:
          "idx_grades_faculty_status",

        fields: [
          "facultyId",
          "gradeStatus",
        ],
      },

      /*
      * Grade workflow processing.
      */

      {
        name:
          "idx_grades_status",

        fields: [
          "gradeStatus",
        ],
      },

      /*
      * Reviewer workload.
      */

      {
        name:
          "idx_grades_reviewer",

        fields: [
          "reviewedBy",
        ],
      },

      /*
      * Reviewer + status.
      */

      {
        name:
          "idx_grades_reviewer_status",

        fields: [
          "reviewedBy",
          "gradeStatus",
        ],
      },

      /*
      * Official grade queries.
      */

      {
        name:
          "idx_grades_official",

        fields: [
          "gradeStatus",
          "letterGrade",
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
      drafts: {
        where: {
          gradeStatus: "DRAFT",
        },
      },

      published: {
        where: {
          gradeStatus: "PUBLISHED",
        },
      },

      sentToDepartmentHead: {
        where: {
          gradeStatus:
            "SENT_TO_DEPARTMENT_HEAD",
        },
      },

      returned: {
        where: {
          gradeStatus: "RETURNED",
        },
      },

      approved: {
        where: {
          gradeStatus: "APPROVED",
        },
      },

      official: {
        where: {
          gradeStatus: "APPROVED",
        },
      },

      byFaculty(facultyId) {
        return {
          where: {
            facultyId,
          },
        };
      },

      byReviewer(reviewedBy) {
        return {
          where: {
            reviewedBy,
          },
        };
      },

      officialByFaculty(facultyId) {
        return {
          where: {
            facultyId,
            gradeStatus: "APPROVED",
          },
        };
      },

      pendingDepartmentReview() {
        return {
          where: {
            gradeStatus:
              "SENT_TO_DEPARTMENT_HEAD",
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
      beforeValidate(grade) {
        /*
        * Normalize review comment.
        */

        if (
          typeof grade.reviewComment ===
          "string"
        ) {
          const comment =
            grade.reviewComment.trim();

          grade.reviewComment =
            comment || null;
        }
      },

      beforeSave(grade) {
        /*
        |--------------------------------------------------------------------------
        | FINAL SCORE VALIDATION
        |--------------------------------------------------------------------------
        */

        if (
          grade.totalScore !== null &&
          grade.totalScore !== undefined
        ) {
          const score =
            Number(grade.totalScore);

          if (
            Number.isNaN(score) ||
            score < 0 ||
            score > 100
          ) {
            throw new Error(
              "Final grade score must be between 0 and 100."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | GRADE POINT VALIDATION
        |--------------------------------------------------------------------------
        */

        if (
          grade.gradePoints !== null &&
          grade.gradePoints !== undefined
        ) {
          const points =
            Number(grade.gradePoints);

          if (
            Number.isNaN(points) ||
            points < 0 ||
            points > 4
          ) {
            throw new Error(
              "Grade points must be between 0.00 and 4.00."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | DRAFT
        |--------------------------------------------------------------------------
        |
        | A draft may temporarily have no final score,
        | letter grade or grade points because the faculty
        | is still entering assessment components.
        |
        */

        if (
          grade.gradeStatus ===
          "DRAFT"
        ) {
          return;
        }

        /*
        |--------------------------------------------------------------------------
        | NON-DRAFT GRADE
        |--------------------------------------------------------------------------
        |
        | Once published, the final calculated result must exist.
        |
        */

        if (
          grade.totalScore === null ||
          grade.totalScore === undefined
        ) {
          throw new Error(
            "A published or reviewed grade must have a final score."
          );
        }

        if (
          !grade.letterGrade
        ) {
          throw new Error(
            "A published or reviewed grade must have a letter grade."
          );
        }

        if (
          grade.gradePoints === null ||
          grade.gradePoints === undefined
        ) {
          throw new Error(
            "A published or reviewed grade must have grade points."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | PUBLISHED
        |--------------------------------------------------------------------------
        */

        if (
          grade.gradeStatus ===
            "PUBLISHED" &&
          !grade.publishedAt
        ) {
          grade.publishedAt =
            new Date();
        }

        /*
        |--------------------------------------------------------------------------
        | SENT TO DEPARTMENT HEAD
        |--------------------------------------------------------------------------
        */

        if (
          grade.gradeStatus ===
            "SENT_TO_DEPARTMENT_HEAD" &&
          !grade.sentToDepartmentHeadAt
        ) {
          grade.sentToDepartmentHeadAt =
            new Date();
        }

        /*
        |--------------------------------------------------------------------------
        | RETURNED
        |--------------------------------------------------------------------------
        */

        if (
          grade.gradeStatus ===
          "RETURNED"
        ) {
          if (
            !grade.reviewedBy
          ) {
            throw new Error(
              "A returned grade must identify the Department Head reviewer."
            );
          }

          if (
            !grade.reviewedAt
          ) {
            grade.reviewedAt =
              new Date();
          }

          if (
            !grade.reviewComment
          ) {
            throw new Error(
              "A returned grade must include a review comment."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | APPROVED
        |--------------------------------------------------------------------------
        */

        if (
          grade.gradeStatus ===
          "APPROVED"
        ) {
          if (
            !grade.reviewedBy
          ) {
            throw new Error(
              "An approved grade must identify the Department Head reviewer."
            );
          }

          if (
            !grade.reviewedAt
          ) {
            grade.reviewedAt =
              new Date();
          }

          if (
            !grade.dateAwarded
          ) {
            grade.dateAwarded =
              new Date();
          }
        }
      },
    },
  }
);

module.exports = Grade;
