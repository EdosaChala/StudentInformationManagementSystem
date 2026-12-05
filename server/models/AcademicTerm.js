const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AcademicTerm = sequelize.define(
  "AcademicTerm",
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
    | Academic Year
    |--------------------------------------------------------------------------
    |
    | Example:
    |
    |   2017
    |   2018
    |
    | The academic year is paired with semester and uniquely identifies
    | one academic term.
    |
    */

    academicYear: {
      type: DataTypes.INTEGER,
      allowNull: false,

      validate: {
        isInt: {
          msg: "Academic year must be a whole number.",
        },

        min: {
          args: [2000],
          msg: "Academic year must be 2000 or later.",
        },

        max: {
          args: [3000],
          msg: "Academic year cannot exceed 3000.",
        },
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Semester
    |--------------------------------------------------------------------------
    |
    | The existing SIMS academic structure supports:
    |
    |   I
    |   II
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
    | Academic Term Dates
    |--------------------------------------------------------------------------
    */

    startDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },

    endDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },

    /*
    |--------------------------------------------------------------------------
    | Registration Period
    |--------------------------------------------------------------------------
    */

    registrationStart: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },

    registrationEnd: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },

    penaltyRegistrationStart: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },

    penaltyRegistrationEnd: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Academic Term Status
    |--------------------------------------------------------------------------
    |
    | UPCOMING
    | ACTIVE
    | COMPLETED
    |
    */

    termStatus: {
      type: DataTypes.ENUM(
        "UPCOMING",
        "ACTIVE",
        "COMPLETED"
      ),

      allowNull: false,

      defaultValue: "UPCOMING",
    },

    /*
    |--------------------------------------------------------------------------
    | Registration Status
    |--------------------------------------------------------------------------
    |
    | NOT_OPEN
    | OPEN
    | CLOSED
    |
    */

    registrationStatus: {
      type: DataTypes.ENUM(
        "NOT_OPEN",
        "OPEN",
        "CLOSED"
      ),

      allowNull: false,

      defaultValue: "NOT_OPEN",
    },

    /*
    |--------------------------------------------------------------------------
    | Current Term
    |--------------------------------------------------------------------------
    |
    | Only the currently active academic term should normally be marked
    | as current. The service/controller layer will enforce the
    | single-current-term rule transactionally.
    |
    */

    isCurrent: {
      type: DataTypes.BOOLEAN,
      allowNull: false,

      defaultValue: false,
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
    | Database Table
    |--------------------------------------------------------------------------
    */

    tableName: "academic_terms",

    timestamps: true,

    /*
    |--------------------------------------------------------------------------
    | Indexes
    |--------------------------------------------------------------------------
    */

    indexes: [
      /*
      * One semester per academic year.
      */

      {
        name:
          "idx_academic_terms_year_semester",

        unique: true,

        fields: [
          "academicYear",
          "semester",
        ],
      },

      /*
      * Current-term lookups.
      */

      {
        name:
          "idx_academic_terms_current",

        fields: ["isCurrent"],
      },

      /*
      * Academic lifecycle.
      */

      {
        name:
          "idx_academic_terms_status",

        fields: ["termStatus"],
      },

      /*
      * Registration window.
      */

      {
        name:
          "idx_academic_terms_registration_status",

        fields: ["registrationStatus"],
      },

      /*
      * Useful combined lookup.
      */

      {
        name:
          "idx_academic_terms_current_status",

        fields: [
          "isCurrent",
          "termStatus",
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
        ["academicYear", "DESC"],
        ["semester", "ASC"],
      ],
    },

    /*
    |--------------------------------------------------------------------------
    | Useful Scopes
    |--------------------------------------------------------------------------
    */

    scopes: {
      current: {
        where: {
          isCurrent: true,
        },
      },

      active: {
        where: {
          termStatus: "ACTIVE",
        },
      },

      upcoming: {
        where: {
          termStatus: "UPCOMING",
        },
      },

      completed: {
        where: {
          termStatus: "COMPLETED",
        },
      },

      registrationOpen: {
        where: {
          registrationStatus: "OPEN",
        },
      },

      registrationClosed: {
        where: {
          registrationStatus: "CLOSED",
        },
      },

      byAcademicYear(academicYear) {
        return {
          where: {
            academicYear,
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

      byYearAndSemester(
        academicYear,
        semester
      ) {
        return {
          where: {
            academicYear,
            semester,
          },
        };
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Hooks
    |--------------------------------------------------------------------------
    |
    | Normalize notes and validate the logical date windows.
    |
    */

    hooks: {
      beforeValidate(term) {
        /*
        * Normalize notes.
        */

        if (
          typeof term.notes === "string"
        ) {
          const notes =
            term.notes.trim();

          term.notes =
            notes || null;
        }

        /*
        * Normalize semester.
        */

        if (
          typeof term.semester === "string"
        ) {
          term.semester =
            term.semester
              .trim()
              .toUpperCase();
        }
      },

      beforeSave(term) {
        /*
        |--------------------------------------------------------------------------
        | Academic Date Validation
        |--------------------------------------------------------------------------
        |
        | endDate must not be before startDate.
        |
        */

        if (
          term.startDate &&
          term.endDate
        ) {
          const start =
            String(term.startDate);

          const end =
            String(term.endDate);

          if (end < start) {
            throw new Error(
              "Academic term end date cannot be before start date."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | Registration Date Validation
        |--------------------------------------------------------------------------
        |
        | registrationEnd must not be before registrationStart.
        |
        */

        if (
          term.registrationStart &&
          term.registrationEnd
        ) {
          const registrationStart =
            String(
              term.registrationStart
            );

          const registrationEnd =
            String(
              term.registrationEnd
            );

          if (
            registrationEnd <
            registrationStart
          ) {
            throw new Error(
              "Registration end date cannot be before registration start date."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | Registration Must Fall Within/Before Term
        |--------------------------------------------------------------------------
        |
        | Registration should not end after the academic term ends.
        |
        */

        if (
          term.penaltyRegistrationStart &&
          term.penaltyRegistrationEnd
        ) {
          if (String(term.penaltyRegistrationEnd) < String(term.penaltyRegistrationStart)) {
            throw new Error(
              "Penalty registration end date cannot be before its start date."
            );
          }
          if (term.registrationEnd && String(term.penaltyRegistrationStart) < String(term.registrationEnd)) {
            throw new Error(
              "Penalty registration cannot start before regular registration ends."
            );
          }
        }
        if (
          term.penaltyRegistrationEnd &&
          term.endDate
        ) {
          if (String(term.penaltyRegistrationEnd) > String(term.endDate)) {
            throw new Error(
              "Penalty registration end date cannot be after academic term end date."
            );
          }
        }
        if (
          term.registrationEnd &&
          term.endDate
        ) {
          if (
            String(term.registrationEnd) >
            String(term.endDate)
          ) {
            throw new Error(
              "Registration end date cannot be after academic term end date."
            );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | Current Term State
        |--------------------------------------------------------------------------
        |
        | A current term should normally be ACTIVE.
        |
        | We do not automatically change the value here because the
        | application/service layer should control institutional term
        | transitions explicitly.
        |
        */

        if (
          term.isCurrent === true &&
          term.termStatus !== "ACTIVE"
        ) {
          throw new Error(
            "Only an ACTIVE academic term can be marked as current."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Completed Terms
        |--------------------------------------------------------------------------
        |
        | A completed term should not remain as the current term.
        |
        */

        if (
          term.termStatus ===
            "COMPLETED" &&
          term.isCurrent === true
        ) {
          throw new Error(
            "A completed academic term cannot be marked as current."
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Registration State Consistency
        |--------------------------------------------------------------------------
        */

        if (
          term.termStatus ===
            "COMPLETED" &&
          term.registrationStatus ===
            "OPEN"
        ) {
          throw new Error(
            "Registration cannot remain open for a completed academic term."
          );
        }
      },
    },
  }
);

module.exports = AcademicTerm;
