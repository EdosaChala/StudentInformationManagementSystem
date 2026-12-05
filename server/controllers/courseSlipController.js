const {
  generateCourseSlipBatch,
  sendCourseSlipBatch,
  getCourseSlipBatch,
  listCourseSlipBatches,
  getStudentSlips,
  getStudentSlipById,
  getCourseSlipByIdForUser,
  markDownloaded,
} = require("../services/courseSlipService");

const {
  generateCourseSlipPdf,
} = require("../services/courseSlipPdfService");

/* =========================================================
   AUTH USER
========================================================= */

function getUserId(req) {
  return (
    req.user?.id ??
    req.user?.userId ??
    null
  );
}

/* =========================================================
   GENERATE BATCH
========================================================= */

async function generateBatch(
  req,
  res
) {
  try {
    const userId =
      getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message:
          "Authentication required.",
      });
    }

    const result =
      await generateCourseSlipBatch({
        userId,

        departmentId:
          req.body.departmentId,

        academicTermId:
          req.body.academicTermId,

        yearLevel:
          req.body.yearLevel ??
          req.body.year,

        generalCreditHours:
          req.body.generalCreditHours,

        selectedCourseIds:
          req.body.selectedCourseIds,

        notes:
          req.body.notes,
      });

    return res.status(201).json({
      message:
        "Course slip batch generated successfully.",

      batch: result.batch,
      skippedStudents: result.skippedStudents || [],
      skippedCount: (result.skippedStudents || []).length,
    });
  } catch (error) {
    console.error(
      "generateBatch error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to generate course-slip batch.",
    });
  }
}

/* =========================================================
   SEND BATCH
========================================================= */

async function sendBatch(
  req,
  res
) {
  try {
    const userId =
      getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message:
          "Authentication required.",
      });
    }

    const result =
      await sendCourseSlipBatch(
        Number(
          req.params.batchId
        ),
        userId
      );

    return res.status(200).json({
      message:
        result.alreadySent
          ? "This course-slip batch has already been sent."
          : "Course slips sent successfully.",

      ...result,
    });
  } catch (error) {
    console.error(
      "sendBatch error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to send course slips.",
    });
  }
}

/* =========================================================
   GET BATCHES
========================================================= */

async function getBatches(
  req,
  res
) {
  try {
    const userId =
      getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message:
          "Authentication required.",
      });
    }

    const User =
      require("../models/User");

    const user =
      await User.findByPk(
        userId
      );

    if (!user) {
      return res.status(401).json({
        message:
          "User not found.",
      });
    }

    const batches =
      await listCourseSlipBatches(
        user
      );

    return res.status(200).json({
      batches,
      count:
        batches.length,
    });
  } catch (error) {
    console.error(
      "getBatches error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to load course-slip batches.",
    });
  }
}

/* =========================================================
   GET ONE BATCH
========================================================= */

async function getBatch(
  req,
  res
) {
  try {
    const userId =
      getUserId(req);

    const User =
      require("../models/User");

    const user =
      await User.findByPk(
        userId
      );

    if (!user) {
      return res.status(401).json({
        message:
          "Authentication required.",
      });
    }

    const batch =
      await getCourseSlipBatch(
        Number(
          req.params.batchId
        ),
        user
      );

    return res.status(200).json({
      batch,
    });
  } catch (error) {
    console.error(
      "getBatch error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to load course-slip batch.",
    });
  }
}

/* =========================================================
   STUDENT: MY SLIPS
========================================================= */

async function getMySlips(
  req,
  res
) {
  try {
    const userId =
      getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message:
          "Authentication required.",
      });
    }

    const slips =
      await getStudentSlips(
        userId
      );

    return res.status(200).json({
      slips,
      count:
        slips.length,
    });
  } catch (error) {
    console.error(
      "getMySlips error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to load your course slips.",
    });
  }
}

/* =========================================================
   STUDENT: ONE SLIP
========================================================= */

async function getMySlip(
  req,
  res
) {
  try {
    const userId =
      getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message:
          "Authentication required.",
      });
    }

    const slip =
      await getStudentSlipById(
        Number(
          req.params.id
        ),
        userId,
        true
      );

    return res.status(200).json({
      slip,
    });
  } catch (error) {
    console.error(
      "getMySlip error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to load course slip.",
    });
  }
}

/* =========================================================
   DOWNLOAD PDF (STUDENT OR STAFF)
========================================================= */

async function downloadPdf(
  req,
  res
) {
  try {
    const userId =
      getUserId(req);

    if (!userId) {
      return res.status(401).json({
        message:
          "Authentication required.",
      });
    }

    const User =
      require("../models/User");

    const user =
      await User.findByPk(
        userId
      );

    if (!user) {
      return res.status(401).json({
        message:
          "User not found.",
      });
    }

    const slip =
      await getCourseSlipByIdForUser(
        Number(
          req.params.id
        ),
        user
      );

    if (
      user.role ===
      "STUDENT"
    ) {
      await markDownloaded(
        slip.id,
        userId
      );
    }

    return generateCourseSlipPdf(
      slip,
      res
    );
  } catch (error) {
    console.error(
      "downloadPdf error:",
      error
    );

    return res.status(400).json({
      message:
        error.message ||
        "Failed to generate course-slip PDF.",
    });
  }
}

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
  generateBatch,
  sendBatch,
  getBatches,
  getBatch,
  getMySlips,
  getMySlip,
  downloadPdf,
};
