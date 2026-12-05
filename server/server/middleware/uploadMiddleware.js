const multer = require("multer");
const {
  freshmanUpload,
} = require("../config/upload");

const freshmanDocumentUpload =
  freshmanUpload.fields([
    {
      name: "grade8",
      maxCount: 1,
    },
    {
      name: "grade9",
      maxCount: 1,
    },
    {
      name: "grade10",
      maxCount: 1,
    },
    {
      name: "grade11",
      maxCount: 1,
    },
    {
      name: "grade12",
      maxCount: 1,
    },
    {
      name: "nationalExam",
      maxCount: 1,
    },
  ]);

function uploadFreshmanDocuments(
  req,
  res,
  next
) {
  freshmanDocumentUpload(
    req,
    res,
    (error) => {
      if (!error) {
        return next();
      }

      console.error(
        "Freshman document upload error:",
        error
      );

      if (
        error instanceof multer.MulterError
      ) {
        if (
          error.code === "LIMIT_FILE_SIZE"
        ) {
          return res.status(400).json({
            message:
              "Each uploaded document must be 5 MB or smaller.",
          });
        }

        if (
          error.code ===
          "LIMIT_UNEXPECTED_FILE"
        ) {
          return res.status(400).json({
            message:
              "Invalid document type or unexpected document field. Only PDF, JPG and PNG files are accepted.",
          });
        }

        return res.status(400).json({
          message:
            "The uploaded documents could not be processed.",
        });
      }

      return res.status(400).json({
        message:
          error?.message ||
          "Document upload failed.",
      });
    }
  );
}

module.exports = {
  uploadFreshmanDocuments,
};