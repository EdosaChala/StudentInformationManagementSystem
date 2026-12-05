const {
  validateFreshmanEligibilityCsv,
  importFreshmanEligibilityRecords,
} = require("../services/freshmanEligibilityImportService");

const FreshmanEligibility = require("../models/FreshmanEligibility");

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

/*
|--------------------------------------------------------------------------
| Get imported freshman eligibility students
|--------------------------------------------------------------------------
*/

async function getFreshmanEligibilityRecords(req, res) {
  try {
    const records = await FreshmanEligibility.findAll({
      attributes: [
        "id",
        "studentId",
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
        "registeredAt",
        "importedAt",
      ],
      order: [
        ["academicYear", "DESC"],
        ["firstName", "ASC"],
        ["middleName", "ASC"],
        ["lastName", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      total: records.length,
      students: records,
    });
  } catch (error) {
    console.error("Fetch freshman eligibility records error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load imported freshman eligibility students.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Preview Freshman Eligibility CSV
|--------------------------------------------------------------------------
|
| IMPORTANT:
|
| This endpoint ONLY validates the uploaded CSV.
|
| It does NOT change the database.
|
|--------------------------------------------------------------------------
*/

async function previewFreshmanEligibilityCsv(
  req,
  res
) {
  try {
    /*
    |--------------------------------------------------------------------------
    | File check
    |--------------------------------------------------------------------------
    */

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message:
          "Please upload a CSV file.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Validate CSV
    |--------------------------------------------------------------------------
    */

    const result =
      await validateFreshmanEligibilityCsv(
        req.file.buffer
      );

    /*
    |--------------------------------------------------------------------------
    | Return preview
    |--------------------------------------------------------------------------
    */

    return res.status(200).json({
      success: true,

      message:
        result.invalidRows > 0
          ? "CSV validation completed. Please review the invalid rows before importing."
          : "CSV validation completed successfully. All rows are valid.",

      file: {
        originalName:
          req.file.originalname,

        size:
          req.file.size,

        mimeType:
          req.file.mimetype,
      },

      summary: {
        totalRows:
          result.totalRows,

        validRows:
          result.validRows,

        invalidRows:
          result.invalidRows,
      },

      validRecords:
        result.validRecords,

      errors:
        result.errors,
    });
  } catch (error) {
    console.error(
      "Freshman eligibility CSV preview error:",
      error
    );

    return res.status(400).json({
      success: false,

      message:
        error?.message ||
        "Unable to validate the CSV file.",
    });
  }
}

/*
|--------------------------------------------------------------------------
| Import Freshman Eligibility CSV
|--------------------------------------------------------------------------
|
| IMPORTANT:
|
| The CSV is VALIDATED AGAIN before importing.
|
| We never trust the frontend preview result.
|
| This protects the system if the CSV changes between
| preview and final import.
|
|--------------------------------------------------------------------------
*/

async function importFreshmanEligibilityCsv(
  req,
  res
) {
  try {
    /*
    |--------------------------------------------------------------------------
    | File check
    |--------------------------------------------------------------------------
    */

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message:
          "Please upload a CSV file.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Require authenticated user
    |--------------------------------------------------------------------------
    |
    | The route will already enforce authentication and
    | ADMIN/REGISTRAR authorization.
    |
    |--------------------------------------------------------------------------
    */

    const importedBy =
      Number(req.user?.id);

    if (
      !Number.isInteger(
        importedBy
      ) ||
      importedBy <= 0
    ) {
      return res.status(401).json({
        success: false,
        message:
          "Authenticated user information is missing.",
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Validate CSV again
    |--------------------------------------------------------------------------
    */

    const validation =
      await validateFreshmanEligibilityCsv(
        req.file.buffer
      );

    /*
    |--------------------------------------------------------------------------
    | Never import invalid CSV rows
    |--------------------------------------------------------------------------
    */

    if (
      validation.invalidRows > 0
    ) {
      return res.status(400).json({
        success: false,

        message:
          "The CSV contains invalid rows. Correct the errors and upload the file again.",

        summary: {
          totalRows:
            validation.totalRows,

          validRows:
            validation.validRows,

          invalidRows:
            validation.invalidRows,
        },

        errors:
          validation.errors,
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Import
    |--------------------------------------------------------------------------
    */

    const created =
      await importFreshmanEligibilityRecords(
        validation.validRecords,
        importedBy
      );

    /*
    |--------------------------------------------------------------------------
    | Response
    |--------------------------------------------------------------------------
    */

    return res.status(201).json({
      success: true,

      message:
        `${created.length} freshman eligibility record(s) imported successfully.`,

      summary: {
        totalRows:
          validation.totalRows,

        importedRows:
          created.length,

        invalidRows: 0,
      },

      records:
        created.map(
          (record) => ({
            id:
              record.id,

            nationalId:
              record.nationalId,

            firstName:
              record.firstName,

            middleName:
              record.middleName,

            lastName:
              record.lastName,

            dateOfBirth:
              record.dateOfBirth,

            gender:
              record.gender,

            academicYear:
              record.academicYear,

            stream:
              record.stream,

            previousSchool:
              record.previousSchool,

            region:
              record.region,

            city:
              record.city,

            woreda:
              record.woreda,

            registrationStatus:
              record.registrationStatus,

            importedBy:
              record.importedBy,

            importedAt:
              record.importedAt,
          })
        ),
    });
  } catch (error) {
    console.error(
      "Freshman eligibility CSV import error:",
      error
    );

    return res.status(400).json({
      success: false,

      message:
        error?.message ||
        "Unable to import the freshman eligibility CSV.",
    });
  }
}

module.exports = {
  getFreshmanEligibilityRecords,
  previewFreshmanEligibilityCsv,
  importFreshmanEligibilityCsv,
};
