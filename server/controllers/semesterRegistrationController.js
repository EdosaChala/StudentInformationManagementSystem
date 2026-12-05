const {
  lookupOwnSemesterRegistration,
  registerOwnStudentForCurrentTerm,
} = require("../services/semesterRegistrationService");

function getUserId(req) {
  return req.user?.id ?? req.user?.userId ?? null;
}

async function lookupStudentId(req, res) {
  try {
    const result = await lookupOwnSemesterRegistration(
      getUserId(req),
      req.body?.studentId
    );
    return res.status(200).json(result);
  } catch (error) {
    return res.status(Number(error.statusCode) || 500).json({
      message: error.message || "Could not verify this Student ID.",
    });
  }
}

async function registerSemester(req, res) {
  try {
    const result = await registerOwnStudentForCurrentTerm(
      getUserId(req),
      req.body?.studentId
    );
    return res.status(result.alreadyRegistered ? 200 : 201).json({
      message: result.alreadyRegistered
        ? "You are already registered for this academic term."
        : "Semester registration completed successfully.",
      ...result,
    });
  } catch (error) {
    return res.status(Number(error.statusCode) || 500).json({
      message: error.message || "Semester registration failed.",
    });
  }
}

module.exports = {
  lookupStudentId,
  registerSemester,
};
