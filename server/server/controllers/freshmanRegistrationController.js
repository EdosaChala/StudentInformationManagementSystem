const fs = require("fs");
const path = require("path");

const {
  createFreshmanApplication,
} = require("../services/freshmanRegistrationService");

function getUploadedFiles(req) {
  return Object.values(
    req.files || {}
  ).flat();
}

async function cleanupUploadedFiles(
  req
) {
  const files =
    getUploadedFiles(req);

  await Promise.all(
    files.map(async (file) => {
      if (!file?.path) {
        return;
      }

      try {
        await fs.promises.unlink(
          file.path
        );
      } catch (error) {
        if (error.code !== "ENOENT") {
          console.error(
            "Failed to delete uploaded file:",
            file.path,
            error
          );
        }
      }
    })
  );
}

async function registerFreshman(
  req,
  res
) {
  try {
    const result =
      await createFreshmanApplication(
        {
          ...req.body,
          files: req.files,
        }
      );

    return res.status(201).json({
      success: true,

      message:
        "Your freshman registration has been submitted successfully. Please wait for university approval.",

      application: result,
    });
  } catch (error) {
    console.error(
      "Freshman registration error:",
      error
    );

    await cleanupUploadedFiles(
      req
    );

    const message =
      error?.message ||
      "Freshman registration failed.";

    return res.status(400).json({
      success: false,
      message,
    });
  }
}

module.exports = {
  registerFreshman,
};