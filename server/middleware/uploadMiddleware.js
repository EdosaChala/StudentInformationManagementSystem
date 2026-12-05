const multer = require("multer");

const {
  freshmanUpload,
} = require("../config/upload");

const uploadFreshmanDocuments =
  freshmanUpload.fields([
    {
      name: "combinedDocument",
      maxCount: 1,
    },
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

module.exports = {
  uploadFreshmanDocuments,
};
