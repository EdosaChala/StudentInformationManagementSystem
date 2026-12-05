const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const GradeChangeRequest = sequelize.define(
  "GradeChangeRequest",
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
    | Grade
    |--------------------------------------------------------------------------
    |
    | The existing official/current grade being requested for change.
    |
    */

    gradeId: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg:
            "Grade ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Grade ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Enrollment
    |--------------------------------------------------------------------------
    |
    | Stored directly as well for traceability and reporting.
    |
    */

    enrollmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,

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
    | Requesting User
    |--------------------------------------------------------------------------
    |
    | Usually the Faculty member requesting the correction.
    |
    */

    requestedBy: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg:
            "Requesting user ID must be a valid integer.",
        },

        min: {
          args: [1],
          msg:
            "Requesting user ID must be greater than zero.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | ORIGINAL GRADE SNAPSHOT
    |--------------------------------------------------------------------------
    |
    | These values preserve exactly what was approved before
    | the change was requested.
    |
    | This is important for auditability.
    |
    */

    originalLetterGrade: {
      type: DataTypes.STRING(5),
      allowNull: false,

      validate: {
        notEmpty: {
          msg:
            "Original letter grade is required.",
        },
      },
    },

    originalGradePoints: {
      type: DataTypes.DECIMAL(3, 2),
      allowNull: false,

      validate: {
        min: {
          args: [0],
          msg:
            "Original grade points cannot be negative.",
        },

        max: {
          args: [4],
          msg:
            "Original grade points cannot exceed 4.00.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | REQUESTED GRADE
    |--------------------------------------------------------------------------
    |
    | The value the faculty is asking the Department Head
    | to approve.
    |
    */

    requestedLetterGrade: {
      type: DataTypes.STRING(5),
      allowNull: false,

      validate: {
        notEmpty: {
          msg:
            "Requested letter grade is required.",
        },
      },
    },

    requestedGradePoints: {
      type: DataTypes.DECIMAL(3, 2),
      allowNull: false,

      validate: {
        min: {
          args: [0],
          msg:
            "Requested grade points cannot be negative.",
        },

        max: {
          args: [4],
          msg:
            "Requested grade points cannot exceed 4.00.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | REASON
    |--------------------------------------------------------------------------
    |
    | The faculty must explain why the official grade
    | needs to be changed.
    |
    */

    reason: {
      type: DataTypes.STRING(1000),
      allowNull: false,

      validate: {
        notEmpty: {
          msg:
            "A reason is required for a grade change request.",
        },

        len: {
          args: [5, 1000],
          msg:
            "Grade change reason must be between 5 and 1000 characters.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | REQUEST STATUS
    |--------------------------------------------------------------------------
    |
    | PENDING
    |   Waiting for Department Head review.
    |
    | APPROVED
    |   Department Head approved the requested change.
    |
    | REJECTED
    |   Department Head rejected the request.
    |
    */

    status: {
      type: DataTypes.ENUM(
        "PENDING",
        "APPROVED",
        "REJECTED"
      ),

      allowNull: false,

      defaultValue: "PENDING",
    },

    /*
    |--------------------------------------------------------------------------
    | REVIEWER
    |--------------------------------------------------------------------------
    |
    | User ID of the Department Head who reviewed the request.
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
    | REVIEWER NOTE
    |--------------------------------------------------------------------------
    |
    | Required when the request is rejected.
    | Useful for explaining approval/rejection decisions.
    |
    */

    reviewerNote: {
      type: DataTypes.STRING(1000),
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | REVIEW TIME
    |--------------------------------------------------------------------------
    */

    reviewedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },

  {
    /*
    |--------------------------------------------------------------------------
    | Database Table
    |--------------------------------------------------------------------------
    */

    tableName: "grade_change_requests",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    */

    indexes: [
      {
        name:
          "idx_grade_change_requests_grade",

        fields: [
          "gradeId",
        ],
      },

      {
        name:
          "idx_grade_change_requests_enrollment",

        fields: [
          "enrollmentId",
        ],
      },

      {
        name:
          "idx_grade_change_requests_requester",

        fields: [
          "requestedBy",
        ],
      },

      {
        name:
          "idx_grade_change_requests_status",

        fields: [
          "status",
        ],
      },

      {
        name:
          "idx_grade_change_requests_reviewer",

        fields: [
          "reviewedBy",
        ],
      },

      {
        name:
          "idx_grade_change_requests_pending",

        fields: [
          "status",
          "reviewedBy",
        ],
      },

      {
        name:
          "idx_grade_change_requests_grade_status",

        fields: [
          "gradeId",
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
        ["createdAt", "DESC"],
      ],
    },

    /*
    |--------------------------------------------------------------------------
    | Useful Scopes
    |--------------------------------------------------------------------------
    */

    scopes: {
      pending: {
        where: {
          status: "PENDING",
        },
      },

      approved: {
        where: {
          status: "APPROVED",
        },
      },

      rejected: {
        where: {
          status: "REJECTED",
        },
      },

      byGrade(gradeId) {
        return {
          where: {
            gradeId,
          },
        };
      },

      byEnrollment(enrollmentId) {
        return {
          where: {
            enrollmentId,
          },
        };
      },

      requestedBy(userId) {
        return {
          where: {
            requestedBy: userId,
          },
        };
      },

      reviewedBy(userId) {
        return {
          where: {
            reviewedBy: userId,
          },
        };
      },

      pendingForReviewer(userId) {
        return {
          where: {
            reviewedBy: userId,
            status: "PENDING",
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
      beforeValidate(request) {
        /*
        * Normalize original letter grade.
        */

        if (
          typeof request.originalLetterGrade ===
          "string"
        ) {
          request.originalLetterGrade =
            request.originalLetterGrade
              .trim()
              .toUpperCase();
        }

        /*
        * Normalize requested letter grade.
        */

        if (
          typeof request.requestedLetterGrade ===
          "string"
        ) {
          request.requestedLetterGrade =
            request.requestedLetterGrade
              .trim()
              .toUpperCase();
        }

        /*
        * Normalize reason.
        */

        if (
          typeof request.reason ===
          "string"
        ) {
          request.reason =
            request.reason.trim();
        }

        /*
        * Normalize reviewer note.
        */

        if (
          typeof request.reviewerNote ===
          "string"
        ) {
          const note =
            request.reviewerNote.trim();

          request.reviewerNote =
            note || null;
        }
      },

      beforeSave(request) {
        /*
        |--------------------------------------------------------------------------
        | VALID LETTER GRADES
        |--------------------------------------------------------------------------
        */

        const allowedLetterGrades = [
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
          "F",
        ];

        if (
          !allowedLetterGrades.includes(
            request.originalLetterGrade
          )
        ) {
          throw new Error(
            "Original letter grade is invalid."
          );
        }

        if (
          !allowedLetterGrades.includes(
            request.requestedLetterGrade
          )
        ) {
          throw new Error(
            "Requested letter grade is invalid."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | ORIGINAL GRADE POINTS
        |--------------------------------------------------------------------------
        */

        const originalPoints =
          Number(
            request.originalGradePoints
          );

        if (
          Number.isNaN(originalPoints) ||
          originalPoints < 0 ||
          originalPoints > 4
        ) {
          throw new Error(
            "Original grade points must be between 0.00 and 4.00."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | REQUESTED GRADE POINTS
        |--------------------------------------------------------------------------
        */

        const requestedPoints =
          Number(
            request.requestedGradePoints
          );

        if (
          Number.isNaN(requestedPoints) ||
          requestedPoints < 0 ||
          requestedPoints > 4
        ) {
          throw new Error(
            "Requested grade points must be between 0.00 and 4.00."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | STATUS VALIDATION
        |--------------------------------------------------------------------------
        */

        if (
          request.status ===
          "PENDING"
        ) {
          /*
          * A pending request must not have a reviewer
          * decision timestamp.
          */

          if (
            request.reviewedAt
          ) {
            throw new Error(
              "A pending grade change request cannot have a review timestamp."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | APPROVED REQUEST
        |--------------------------------------------------------------------------
        */

        if (
          request.status ===
          "APPROVED"
        ) {
          if (
            !request.reviewedBy
          ) {
            throw new Error(
              "An approved grade change request must identify the reviewer."
            );
          }

          if (
            !request.reviewedAt
          ) {
            request.reviewedAt =
              new Date();
          }
        }

        /*
        |--------------------------------------------------------------------------
        | REJECTED REQUEST
        |--------------------------------------------------------------------------
        */

        if (
          request.status ===
          "REJECTED"
        ) {
          if (
            !request.reviewedBy
          ) {
            throw new Error(
              "A rejected grade change request must identify the reviewer."
            );
          }

          if (
            !request.reviewedAt
          ) {
            request.reviewedAt =
              new Date();
          }

          if (
            !request.reviewerNote
          ) {
            throw new Error(
              "A rejected grade change request must include a reviewer note."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | REQUESTED VALUE SHOULD ACTUALLY BE DIFFERENT
        |--------------------------------------------------------------------------
        */

        if (
          request.originalLetterGrade ===
            request.requestedLetterGrade &&
          Number(
            request.originalGradePoints
          ) ===
            Number(
              request.requestedGradePoints
            )
        ) {
          throw new Error(
            "The requested grade must be different from the original grade."
          );
        }
      },
    },
  }
);

module.exports = GradeChangeRequest;