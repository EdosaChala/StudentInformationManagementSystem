const fs = require("fs");
const path = require("path");

const {
  registerFreshman,
  getFreshmanById,
  getAllFreshmanApplications,
  updateFreshmanStatus,
  verifyDocument,
  getFreshmanDocumentById,
} = require("../services/freshmanRegistrationService");

const {
  uploadDirectory,
} = require("../config/upload");

const AcademicTerm = require("../models/AcademicTerm");
const FreshmanApplication = require("../models/FreshmanApplication");
const { Op } = require("sequelize");

const FRESHMAN_LATE_PENALTY_PER_DAY = 100;

function startOfDay(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

async function getFreshmanRegistrationTerm() {
  const currentTerm = await AcademicTerm.findOne({
    where: { isCurrent: true },
    order: [["academicYear", "DESC"], ["id", "DESC"]],
  });

  if (!currentTerm || currentTerm.semester !== "II") return currentTerm;

  const firstSemesterTerm = await AcademicTerm.findOne({
    where: {
      academicYear: currentTerm.academicYear,
      semester: "I",
    },
    order: [["id", "DESC"]],
  });

  return firstSemesterTerm || currentTerm;
}

/*
|--------------------------------------------------------------------------
| PUBLIC FRESHMAN REGISTRATION TIMING
|--------------------------------------------------------------------------
*/

const getFreshmanRegistrationInfo = async (req, res) => {
  try {
    const term = await getFreshmanRegistrationTerm();

    if (!term) {
      return res.status(404).json({
        success: false,
        message: "No current registration period is configured.",
      });
    }

    const today = startOfDay(new Date());
    const registrationEnd = startOfDay(term.registrationEnd);
    const penaltyStart = term.penaltyRegistrationStart ? startOfDay(term.penaltyRegistrationStart) : null;
    const penaltyEnd = term.penaltyRegistrationEnd ? startOfDay(term.penaltyRegistrationEnd) : null;
    const isLateRegistration = today > registrationEnd && (!penaltyEnd || today <= penaltyEnd);
    const penaltyRegistrationClosed = Boolean(penaltyEnd && today > penaltyEnd);
    const daysLate = isLateRegistration
      ? Math.ceil((today - registrationEnd) / (1000 * 60 * 60 * 24))
      : 0;

    return res.json({
      success: true,
      academicYear: term.academicYear,
      semester: term.semester,
      registrationStart: term.registrationStart,
      registrationEnd: term.registrationEnd,
      penaltyRegistrationStart: term.penaltyRegistrationStart,
      penaltyRegistrationEnd: term.penaltyRegistrationEnd,
      penaltyRegistrationClosed,
      isLateRegistration,
      daysLate,
      penaltyAmount: daysLate * FRESHMAN_LATE_PENALTY_PER_DAY,
      penaltyPerDay: FRESHMAN_LATE_PENALTY_PER_DAY,
    });
  } catch (error) {
    console.error("Freshman registration info error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load freshman registration information.",
    });
  }
};

/*
|--------------------------------------------------------------------------
| FRESHMAN PENALTY REGISTRATIONS
|--------------------------------------------------------------------------
*/

function getFreshmanPenaltyValues(application, registrationEnd) {
  const submittedAt = application.submittedAt
    ? new Date(application.submittedAt)
    : null;
  const storedDaysLate = Number(application.daysLate || 0);
  const storedPenalty = Number(application.penaltyAmount || 0);
  const deadline = registrationEnd ? startOfDay(registrationEnd) : null;
  const submittedDay = submittedAt ? startOfDay(submittedAt) : null;
  const legacyLate = Boolean(
    deadline && submittedDay && submittedDay > deadline
  );
  const daysLate = storedDaysLate > 0
    ? storedDaysLate
    : legacyLate
      ? Math.ceil((submittedDay - deadline) / (1000 * 60 * 60 * 24))
      : 0;

  return {
    isLateRegistration:
      application.isLateRegistration === true ||
      daysLate > 0 ||
      storedPenalty > 0 ||
      legacyLate,
    daysLate,
    penaltyAmount:
      storedPenalty > 0 ? storedPenalty : daysLate * FRESHMAN_LATE_PENALTY_PER_DAY,
    penaltyStatus: application.penaltyStatus || "UNPAID",
  };
}

const getLateFreshmanRegistrations = async (req, res) => {
  try {
    const term = await AcademicTerm.findOne({
      where: { isCurrent: true },
      attributes: ["academicYear", "semester", "registrationEnd"],
    });

    const applications = await FreshmanApplication.findAll({
      order: [["submittedAt", "DESC"]],
    });

    const lateApplications = applications
      .map((application) => {
        const penalty = getFreshmanPenaltyValues(
          application,
          term?.registrationEnd
        );

        return {
          ...application.toJSON(),
          ...penalty,
          registrationType: "FRESHMAN",
          academicTerm: term || null,
        };
      })
      .filter((application) => application.isLateRegistration);

    const requestedStatus = String(req.query.penaltyStatus || "")
      .trim()
      .toUpperCase();
    const filteredApplications = requestedStatus
      ? lateApplications.filter(
          (application) => application.penaltyStatus === requestedStatus
        )
      : lateApplications;

    return res.json({
      success: true,
      applications: filteredApplications,
      count: filteredApplications.length,
    });
  } catch (error) {
    console.error("Get late freshman registrations error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load late freshman registrations.",
    });
  }
};

const updateFreshmanPenaltyStatus = async (req, res) => {
  try {
    const penaltyStatus = String(req.body.penaltyStatus || "")
      .trim()
      .toUpperCase();

    if (!["PAID", "UNPAID", "WAIVED"].includes(penaltyStatus)) {
      return res.status(400).json({
        success: false,
        message: "penaltyStatus must be PAID, UNPAID, or WAIVED.",
      });
    }

    const application = await FreshmanApplication.findByPk(req.params.id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Freshman application not found.",
      });
    }

    const term = await AcademicTerm.findOne({
      where: { isCurrent: true },
      attributes: ["registrationEnd"],
    });
    const penalty = getFreshmanPenaltyValues(application, term?.registrationEnd);

    if (!penalty.isLateRegistration) {
      return res.status(400).json({
        success: false,
        message: "This freshman application is not a late registration.",
      });
    }

    application.isLateRegistration = true;
    application.daysLate = penalty.daysLate;
    application.penaltyAmount = penalty.penaltyAmount;
    application.penaltyStatus = penaltyStatus;
    await application.save();

    return res.json({
      success: true,
      message: `Freshman penalty status updated to ${penaltyStatus}.`,
      application,
    });
  } catch (error) {
    console.error("Update freshman penalty status error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update freshman penalty status.",
    });
  }
};

/*
|--------------------------------------------------------------------------
| CREATE FRESHMAN APPLICATION
|--------------------------------------------------------------------------
*/

const createFreshmanApplication = async (
  req,
  res
) => {
  try {
    const result =
      await registerFreshman(
        req.body,
        req.files
      );

    return res.status(201).json({
      success: true,

      message:
        "Freshman application submitted successfully. Your application is pending review.",

      application:
        result.application,

      documents:
        result.documents,
    });

  } catch (error) {
    console.error(
      "Freshman registration error:",
      error
    );

    return res.status(400).json({
      success: false,

      message:
        error.message ||
        "Failed to submit freshman application.",
    });
  }
};


/*
|--------------------------------------------------------------------------
| GET ONE FRESHMAN APPLICATION
|--------------------------------------------------------------------------
*/

const getFreshmanApplication =
  async (req, res) => {
    try {
      const application =
        await getFreshmanById(
          req.params.id
        );

      if (!application) {
        return res.status(404).json({
          success: false,

          message:
            "Freshman application not found.",
        });
      }

      return res.status(200).json({
        success: true,
        application,
      });

    } catch (error) {
      console.error(
        "Get freshman application error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          error.message ||
          "Failed to load freshman application.",
      });
    }
  };


/*
|--------------------------------------------------------------------------
| GET ALL FRESHMAN APPLICATIONS
|--------------------------------------------------------------------------
*/

const getFreshmanApplications =
  async (req, res) => {
    try {
      const applications =
        await getAllFreshmanApplications();

      return res.status(200).json({
        success: true,
        applications,
      });

    } catch (error) {
      console.error(
        "Get freshman applications error:",
        error
      );

      return res.status(500).json({
        success: false,

        message:
          error.message ||
          "Failed to load freshman applications.",
      });
    }
  };


/*
|--------------------------------------------------------------------------
| APPROVE / REJECT FRESHMAN APPLICATION
|--------------------------------------------------------------------------
*/

const changeFreshmanApplicationStatus =
  async (req, res) => {
    try {
      /*
       * The authenticated administrator/registrar
       * is always the real reviewer.
       *
       * We do not trust a reviewer ID supplied
       * by the frontend.
       */
      const payload = {
        ...req.body,
        reviewedBy: req.user.id,
      };

      const application =
        await updateFreshmanStatus(
          req.params.id,
          payload
        );

      return res.status(200).json({
        success: true,

        message:
          "Application status updated successfully.",

        application,
      });

    } catch (error) {
      console.error(
        "Update freshman application status error:",
        error
      );

      return res.status(400).json({
        success: false,

        message:
          error.message ||
          "Failed to update application status.",
      });
    }
  };


/*
|--------------------------------------------------------------------------
| VERIFY FRESHMAN DOCUMENT
|--------------------------------------------------------------------------
*/

const verifyFreshmanDocument =
  async (req, res) => {
    try {
      /*
       * Again, use the authenticated reviewer
       * rather than trusting the frontend.
       */
      const payload = {
        ...req.body,
        verifiedBy: req.user.id,
      };

      const document =
        await verifyDocument(
          req.params.documentId,
          payload
        );

      return res.status(200).json({
        success: true,

        message:
          "Document verification updated successfully.",

        document,
      });

    } catch (error) {
      console.error(
        "Verify freshman document error:",
        error
      );

      return res.status(400).json({
        success: false,

        message:
          error.message ||
          "Failed to update document verification.",
      });
    }
  };


/*
|--------------------------------------------------------------------------
| VIEW / OPEN FRESHMAN DOCUMENT
|--------------------------------------------------------------------------
|
| Opens PDF/JPG/JPEG/PNG directly in the browser.
|
| GET:
| /api/freshman/documents/:documentId/view
|
|--------------------------------------------------------------------------
*/

const viewFreshmanDocument =
  async (req, res) => {
    try {
      const document =
        await getFreshmanDocumentById(
          req.params.documentId
        );

      /*
       * The database stores the path created by multer.
       */
      const storedPath =
        path.resolve(
          String(
            document.filePath || ""
          )
        );

      /*
       * Resolve the approved upload directory.
       */
      const freshmanUploadDirectory =
        path.resolve(
          uploadDirectory
        );

      /*
       * Security check:
       *
       * The file must physically remain
       * inside server/uploads/freshman.
       *
       * This prevents accidental or malicious
       * access to arbitrary server files.
       */
      const relativePath =
        path.relative(
          freshmanUploadDirectory,
          storedPath
        );

      const isInsideUploadDirectory =
        relativePath &&
        !relativePath.startsWith("..") &&
        !path.isAbsolute(relativePath);

      if (
        !isInsideUploadDirectory
      ) {
        console.error(
          "Blocked invalid freshman document path:",
          storedPath
        );

        return res.status(403).json({
          success: false,

          message:
            "The requested document path is not allowed.",
        });
      }

      /*
       * Check that the file actually exists.
       */
      let fileStats;

      try {
        fileStats =
          await fs.promises.stat(
            storedPath
          );
      } catch (error) {
        console.error(
          "Freshman document file missing:",
          error
        );

        return res.status(404).json({
          success: false,

          message:
            "The uploaded document file was not found on the server.",
        });
      }

      if (!fileStats.isFile()) {
        return res.status(404).json({
          success: false,

          message:
            "The requested document is not a valid file.",
        });
      }

      /*
       * Only allow the file formats that
       * the upload middleware accepts.
       */
      const allowedMimeTypes = new Set([
        "application/pdf",
        "image/jpeg",
        "image/png",
      ]);

      const mimeType =
        String(
          document.mimeType || ""
        )
          .trim()
          .toLowerCase();

      if (
        !allowedMimeTypes.has(
          mimeType
        )
      ) {
        return res.status(415).json({
          success: false,

          message:
            "This document format cannot be displayed.",
        });
      }

      /*
       * Security / browser headers.
       */
      res.setHeader(
        "Content-Type",
        mimeType
      );

      res.setHeader(
        "Content-Disposition",
        `inline; filename="${encodeURIComponent(
          document.originalName ||
          document.fileName ||
          "freshman-document"
        )}"`
      );

      res.setHeader(
        "X-Content-Type-Options",
        "nosniff"
      );

      res.setHeader(
        "Cache-Control",
        "private, no-store, max-age=0"
      );

      return res.sendFile(
        storedPath
      );

    } catch (error) {
      console.error(
        "View freshman document error:",
        error
      );

      const status =
        error.message ===
        "Freshman document not found."
          ? 404
          : 400;

      return res.status(status).json({
        success: false,

        message:
          error.message ||
          "Failed to open freshman document.",
      });
    }
  };


/*
|--------------------------------------------------------------------------
| EXPORTS
|--------------------------------------------------------------------------
*/

module.exports = {
  getFreshmanRegistrationInfo,
  getLateFreshmanRegistrations,
  updateFreshmanPenaltyStatus,
  createFreshmanApplication,
  getFreshmanApplication,
  getFreshmanApplications,
  changeFreshmanApplicationStatus,
  verifyFreshmanDocument,
  viewFreshmanDocument,
};
