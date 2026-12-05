const FreshmanEligibility = require("../models/FreshmanEligibility");
const { normalizeFAN } = require("../utils/ethiopianValidation");

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

function clean(value) {
  if (value === undefined || value === null) {
    return "";
  }

  return String(value).trim();
}

function normalizeNationalId(value) {
  return normalizeFAN(value) || "";
}

/*
|--------------------------------------------------------------------------
| Verify Freshman Eligibility
|--------------------------------------------------------------------------
|
| PUBLIC ENDPOINT
|
| The applicant provides only the National ID.
|
| The official student information is retrieved from the
| university's imported eligibility list.
|
|--------------------------------------------------------------------------
*/

async function checkFreshmanEligibility(req, res) {
  try {
    const nationalId =
      normalizeNationalId(req.params.nationalId);

    if (!nationalId) {
      return res.status(400).json({
        message: "FAN must contain exactly 12 digits.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Find official eligibility record
    |--------------------------------------------------------------------------
    */

    const eligibility =
      await FreshmanEligibility.findOne({
        where: {
          nationalId,
        },
        attributes: [
          "id",
          "nationalId",
          "firstName",
          "middleName",
          "lastName",
          "dateOfBirth",
          "gender",
          "academicYear",
          "stream",
          "previousSchool",
          "region",
          "city",
          "woreda",
          "registrationStatus",
        ],
      });

    if (!eligibility) {
      return res.status(404).json({
        eligible: false,
        message:
          "This National ID was not found in the official freshman eligibility list.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Check registration status
    |--------------------------------------------------------------------------
    */

    const registrationStatus =
      clean(
        eligibility.registrationStatus
      ).toUpperCase();

    if (registrationStatus === "REGISTERED") {
      return res.status(409).json({
        eligible: false,
        alreadyRegistered: true,
        message:
          "This National ID has already been used for freshman registration.",
      });
    }

    if (registrationStatus === "BLOCKED") {
      return res.status(403).json({
        eligible: false,
        blocked: true,
        message:
          "This student is currently blocked from freshman registration. Please contact the Registrar.",
      });
    }

    if (registrationStatus !== "ELIGIBLE") {
      return res.status(409).json({
        eligible: false,
        message:
          "This National ID is not currently eligible for freshman registration.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Return official information
    |--------------------------------------------------------------------------
    */

    return res.status(200).json({
      eligible: true,
      message:
        "National ID verified successfully.",
      student: {
        id: eligibility.id,
        nationalId:
          eligibility.nationalId,
        firstName:
          eligibility.firstName,
        middleName:
          eligibility.middleName,
        lastName:
          eligibility.lastName,
        dateOfBirth:
          eligibility.dateOfBirth,
        gender:
          eligibility.gender,
        academicYear:
          eligibility.academicYear,
        stream:
          eligibility.stream,
        previousSchool:
          eligibility.previousSchool,
        region:
          eligibility.region,
        city:
          eligibility.city,
        woreda:
          eligibility.woreda,
      },
    });
  } catch (error) {
    console.error(
      "Check freshman eligibility error:",
      error
    );

    return res.status(500).json({
      eligible: false,
      message:
        "Unable to verify the National ID at this time.",
    });
  }
}

module.exports = {
  checkFreshmanEligibility,
};