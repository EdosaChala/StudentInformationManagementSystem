const {
  AcademicTerm,
} = require("../models");

const {
  refreshTermStatuses,
  calculateTermStatus,
  calculateRegistrationStatus,
} = require("../services/academicTermService");

const sequelize = require("../config/database");

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

function isValidDate(value) {
  if (!value) {
    return false;
  }

  return /^\d{4}-\d{2}-\d{2}$/.test(
    value
  );
}

function validateDates(body) {
  const {
    startDate,
    endDate,
    registrationStart,
    registrationEnd,
    penaltyRegistrationStart,
    penaltyRegistrationEnd,
  } = body;

  if (
    !isValidDate(startDate) ||
    !isValidDate(endDate) ||
    !isValidDate(registrationStart) ||
    !isValidDate(registrationEnd)
  ) {
    return "All academic term dates must use YYYY-MM-DD format.";
  }

  if (startDate > endDate) {
    return "Academic term start date cannot be after end date.";
  }

  if (
    registrationStart >
    registrationEnd
  ) {
    return "Registration start date cannot be after registration end date.";
  }

  if (
    registrationStart >
    endDate
  ) {
    return "Registration cannot start after the academic term ends.";
  }

  if (
    registrationEnd >
    endDate
  ) {
    return "Registration cannot end after the academic term ends.";
  }

  if ((penaltyRegistrationStart && !penaltyRegistrationEnd) || (!penaltyRegistrationStart && penaltyRegistrationEnd)) {
    return "Penalty registration start and end dates must be provided together.";
  }
  if (penaltyRegistrationStart && penaltyRegistrationEnd) {
    if (penaltyRegistrationStart > penaltyRegistrationEnd) return "Penalty registration start date cannot be after its end date.";
    if (penaltyRegistrationStart < registrationEnd) return "Penalty registration cannot start before regular registration ends.";
    if (penaltyRegistrationEnd > endDate) return "Penalty registration cannot end after the academic term ends.";
  }

  return null;
}

function normalizeSemester(
  value
) {
  return String(
    value || ""
  ).trim().toUpperCase();
}

/*
|--------------------------------------------------------------------------
| Get all academic terms
|--------------------------------------------------------------------------
*/

async function getAcademicTerms(
  req,
  res
) {
  try {
    await refreshTermStatuses();

    const terms =
      await AcademicTerm.findAll({
        order: [
          ["academicYear", "DESC"],
          ["semester", "ASC"],
        ],
      });

    return res.json({
      terms,
      count: terms.length,
    });
  } catch (error) {
    console.error(
      "Get academic terms error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load academic terms.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Get current term
|--------------------------------------------------------------------------
*/

async function getCurrentAcademicTerm(
  req,
  res
) {
  try {
    await refreshTermStatuses();

    const current =
      await AcademicTerm.findOne({
        where: {
          isCurrent: true,
        },
      });

    if (!current) {
      return res.status(404).json({
        message:
          "No current academic term has been configured.",
      });
    }

    return res.json(current);
  } catch (error) {
    console.error(
      "Get current academic term error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load current academic term.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Get one term
|--------------------------------------------------------------------------
*/

async function getAcademicTermById(
  req,
  res
) {
  try {
    await refreshTermStatuses();

    const id = Number(
      req.params.id
    );

    if (!Number.isInteger(id)) {
      return res.status(400).json({
        message:
          "Invalid academic term ID.",
      });
    }

    const term =
      await AcademicTerm.findByPk(id);

    if (!term) {
      return res.status(404).json({
        message:
          "Academic term not found.",
      });
    }

    return res.json(term);
  } catch (error) {
    console.error(
      "Get academic term error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to load academic term.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Create term
|--------------------------------------------------------------------------
*/

async function createAcademicTerm(
  req,
  res
) {
  const transaction =
    await sequelize.transaction();

  try {
    const academicYear =
      Number(
        req.body.academicYear
      );

    const semester =
      normalizeSemester(
        req.body.semester
      );

    const {
      startDate,
      endDate,
      registrationStart,
      registrationEnd,
      penaltyRegistrationStart,
      penaltyRegistrationEnd,
      notes,
    } = req.body;

    const isCurrent =
      Boolean(
        req.body.isCurrent
      );

    if (
      !Number.isInteger(
        academicYear
      )
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Academic year must be a valid integer.",
      });
    }

    if (
      !["I", "II"].includes(
        semester
      )
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Semester must be I or II.",
      });
    }

    const dateError =
      validateDates(req.body);

    if (dateError) {
      await transaction.rollback();

      return res.status(400).json({
        message: dateError,
      });
    }

    const existing =
      await AcademicTerm.findOne({
        where: {
          academicYear,
          semester,
        },
        transaction,
      });

    if (existing) {
      await transaction.rollback();

      return res.status(409).json({
        message:
          `Academic year ${academicYear}, semester ${semester} already exists.`,
      });
    }

    if (isCurrent) {
      await AcademicTerm.update(
        {
          isCurrent: false,
        },
        {
          where: {},
          transaction,
        }
      );
    }

    const today = new Date();

    const temporaryTerm = {
      startDate,
      endDate,
      registrationStart,
      registrationEnd,
      penaltyRegistrationStart,
      penaltyRegistrationEnd,
    };

    const termStatus =
      calculateTermStatus(
        temporaryTerm
      );

    const registrationStatus =
      calculateRegistrationStatus(
        temporaryTerm
      );

    const term =
      await AcademicTerm.create(
        {
          academicYear,
          semester,
          startDate,
          endDate,
          registrationStart,
          registrationEnd,
          penaltyRegistrationStart: penaltyRegistrationStart || null,
          penaltyRegistrationEnd: penaltyRegistrationEnd || null,
          termStatus,
          registrationStatus,
          isCurrent,
          notes:
            notes ||
            null,
        },
        {
          transaction,
        }
      );

    await transaction.commit();

    return res
      .status(201)
      .json(term);
  } catch (error) {
    await transaction.rollback();

    console.error(
      "Create academic term error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to create academic term.",
      error:
        process.env.NODE_ENV ===
        "development"
          ? error.message
          : undefined,
    });
  }
}

/*
|--------------------------------------------------------------------------
| Update term
|--------------------------------------------------------------------------
*/

async function updateAcademicTerm(
  req,
  res
) {
  const transaction =
    await sequelize.transaction();

  try {
    const id = Number(
      req.params.id
    );

    if (!Number.isInteger(id)) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Invalid academic term ID.",
      });
    }

    const term =
      await AcademicTerm.findByPk(
        id,
        {
          transaction,
        }
      );

    if (!term) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "Academic term not found.",
      });
    }

    const academicYear =
      req.body.academicYear ===
      undefined
        ? term.academicYear
        : Number(
            req.body.academicYear
          );

    const semester =
      req.body.semester ===
      undefined
        ? term.semester
        : normalizeSemester(
            req.body.semester
          );

    const startDate =
      req.body.startDate ??
      term.startDate;

    const endDate =
      req.body.endDate ??
      term.endDate;

    const registrationStart =
      req.body.registrationStart ??
      term.registrationStart;

    const registrationEnd =
      req.body.registrationEnd ??
      term.registrationEnd;

    const penaltyRegistrationStart =
      req.body.penaltyRegistrationStart ??
      term.penaltyRegistrationStart;

    const penaltyRegistrationEnd =
      req.body.penaltyRegistrationEnd ??
      term.penaltyRegistrationEnd;
    const isCurrent =
      req.body.isCurrent ===
      undefined
        ? term.isCurrent
        : Boolean(
            req.body.isCurrent
          );

    if (
      !Number.isInteger(
        academicYear
      )
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Academic year must be a valid integer.",
      });
    }

    if (
      !["I", "II"].includes(
        semester
      )
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Semester must be I or II.",
      });
    }

    const dateError =
      validateDates({
        startDate,
        endDate,
        registrationStart,
        registrationEnd,
        penaltyRegistrationStart,
        penaltyRegistrationEnd,
      });

    if (dateError) {
      await transaction.rollback();

      return res.status(400).json({
        message: dateError,
      });
    }

    const duplicate =
      await AcademicTerm.findOne({
        where: {
          academicYear,
          semester,
        },

        transaction,
      });

    if (
      duplicate &&
      duplicate.id !== term.id
    ) {
      await transaction.rollback();

      return res.status(409).json({
        message:
          "Another academic term with the same year and semester already exists.",
      });
    }

    if (isCurrent) {
      await AcademicTerm.update(
        {
          isCurrent: false,
        },
        {
          where: {},
          transaction,
        }
      );
    }

    term.academicYear =
      academicYear;

    term.semester =
      semester;

    term.startDate =
      startDate;

    term.endDate =
      endDate;

    term.registrationStart =
      registrationStart;

    term.registrationEnd =
      registrationEnd;
    term.penaltyRegistrationStart =
      penaltyRegistrationStart || null;
    term.penaltyRegistrationEnd =
      penaltyRegistrationEnd || null;
    term.termStatus =
      calculateTermStatus({
        startDate,
        endDate,
      });

    term.registrationStatus =
      calculateRegistrationStatus({
        registrationStart,
        registrationEnd,
      });

    term.isCurrent =
      isCurrent;

    if (
      req.body.notes !==
      undefined
    ) {
      term.notes =
        req.body.notes ||
        null;
    }

    await term.save({
      transaction,
    });

    await transaction.commit();

    return res.json(term);
  } catch (error) {
    await transaction.rollback();

    console.error(
      "Update academic term error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update academic term.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Set current term
|--------------------------------------------------------------------------
*/

async function setCurrentAcademicTerm(
  req,
  res
) {
  const transaction =
    await sequelize.transaction();

  try {
    const id = Number(
      req.params.id
    );

    if (!Number.isInteger(id)) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Invalid academic term ID.",
      });
    }

    const term =
      await AcademicTerm.findByPk(
        id,
        {
          transaction,
        }
      );

    if (!term) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "Academic term not found.",
      });
    }

    await AcademicTerm.update(
      {
        isCurrent: false,
      },
      {
        where: {},
        transaction,
      }
    );

    term.isCurrent =
      true;

    await term.save({
      transaction,
    });

    await transaction.commit();

    return res.json({
      message:
        "Current academic term updated successfully.",
      term,
    });
  } catch (error) {
    await transaction.rollback();

    console.error(
      "Set current academic term error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to set current academic term.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Delete term
|--------------------------------------------------------------------------
*/

async function deleteAcademicTerm(
  req,
  res
) {
  try {
    const id = Number(
      req.params.id
    );

    if (!Number.isInteger(id)) {
      return res.status(400).json({
        message:
          "Invalid academic term ID.",
      });
    }

    const term =
      await AcademicTerm.findByPk(id);

    if (!term) {
      return res.status(404).json({
        message:
          "Academic term not found.",
      });
    }

    if (term.isCurrent) {
      return res.status(400).json({
        message:
          "The current academic term cannot be deleted.",
      });
    }

    if (
      term.termStatus !==
      "UPCOMING"
    ) {
      return res.status(400).json({
        message:
          "Only upcoming academic terms can be deleted. Historical academic records should be preserved.",
      });
    }

    await term.destroy();

    return res.json({
      message:
        "Academic term deleted successfully.",
    });
  } catch (error) {
    console.error(
      "Delete academic term error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete academic term.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  getAcademicTerms,
  getCurrentAcademicTerm,
  getAcademicTermById,
  createAcademicTerm,
  updateAcademicTerm,
  setCurrentAcademicTerm,
  deleteAcademicTerm,
};