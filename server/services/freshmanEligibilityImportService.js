const { parse } = require("csv-parse/sync");
const { Op } = require("sequelize");

const sequelize = require("../config/database");
const FreshmanEligibility = require("../models/FreshmanEligibility");
const Student = require("../models/Student");
const { isValidFAN } = require("../utils/ethiopianValidation");

/*
|--------------------------------------------------------------------------
| Required CSV headers
|--------------------------------------------------------------------------
*/

const REQUIRED_HEADERS = [
  "NationalID",
  "FirstName",
  "MiddleName",
  "LastName",
  "DateOfBirth",
  "Gender",
  "AcademicYear",
  "Stream",
  "PreviousSchool",
  "Region",
  "City",
  "Woreda",
];

/*
|--------------------------------------------------------------------------
| Allowed values
|--------------------------------------------------------------------------
*/

const ALLOWED_GENDERS = new Set([
  "MALE",
  "FEMALE",
]);

const ALLOWED_STREAMS = new Set([
  "NATURAL_SCIENCE",
]);

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

function clean(value) {
  if (
    value === undefined ||
    value === null
  ) {
    return "";
  }

  return String(value).trim();
}

function normalizeNationalId(value) {
  return clean(value);
}

function normalizeGender(value) {
  return clean(value).toUpperCase();
}

function normalizeStream(value) {
  return clean(value).toUpperCase();
}

/*
|--------------------------------------------------------------------------
| Date validation
|--------------------------------------------------------------------------
|
| Expected format:
|
| YYYY-MM-DD
|
|--------------------------------------------------------------------------
*/

function isValidDateOfBirth(value) {
  const date = clean(value);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsed = new Date(
    `${date}T00:00:00.000Z`
  );

  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  const [year, month, day] =
    date.split("-").map(Number);

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() + 1 === month &&
    parsed.getUTCDate() === day
  );
}

/*
|--------------------------------------------------------------------------
| Academic year validation
|--------------------------------------------------------------------------
|
| Examples:
|
| 2025/26
| 2026/27
|
|--------------------------------------------------------------------------
*/

function isValidAcademicYear(value) {
  return /^\d{4}\/\d{2}$/.test(
    clean(value)
  );
}

/*
|--------------------------------------------------------------------------
| Header validation
|--------------------------------------------------------------------------
*/

function validateHeaders(headers) {
  const actualHeaders = headers.map(
    (header) => clean(header)
  );

  const missingHeaders =
    REQUIRED_HEADERS.filter(
      (requiredHeader) =>
        !actualHeaders.includes(
          requiredHeader
        )
    );

  const unexpectedHeaders =
    actualHeaders.filter(
      (header) =>
        !REQUIRED_HEADERS.includes(
          header
        )
    );

  return {
    valid:
      missingHeaders.length === 0 &&
      unexpectedHeaders.length === 0,

    actualHeaders,

    missingHeaders,

    unexpectedHeaders,
  };
}

/*
|--------------------------------------------------------------------------
| Normalize row
|--------------------------------------------------------------------------
*/

function normalizeRow(row) {
  return {
    NationalID:
      normalizeNationalId(
        row.NationalID
      ),

    FirstName:
      clean(row.FirstName),

    MiddleName:
      clean(row.MiddleName),

    LastName:
      clean(row.LastName),

    DateOfBirth:
      clean(row.DateOfBirth),

    Gender:
      normalizeGender(row.Gender),

    AcademicYear:
      clean(row.AcademicYear),

    Stream:
      normalizeStream(row.Stream),

    PreviousSchool:
      clean(row.PreviousSchool),

    Region:
      clean(row.Region),

    City:
      clean(row.City),

    Woreda:
      clean(row.Woreda),
  };
}

/*
|--------------------------------------------------------------------------
| Validate individual row
|--------------------------------------------------------------------------
*/

function validateRow(
  row,
  rowNumber,
  seenNationalIds
) {
  const errors = [];

  /*
  |--------------------------------------------------------------------------
  | National ID
  |--------------------------------------------------------------------------
  */

  if (!row.NationalID) {
    errors.push(
      "National ID is required."
    );
  } else if (!isValidFAN(row.NationalID)) {
    errors.push(
      "FAN must contain exactly 12 digits."
    );
  } else if (
    seenNationalIds.has(
      row.NationalID
    )
  ) {
    errors.push(
      "Duplicate National ID in this CSV file."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Names
  |--------------------------------------------------------------------------
  */

  if (!row.FirstName) {
    errors.push(
      "First name is required."
    );
  }

  if (!row.MiddleName) {
    errors.push(
      "Middle name is required."
    );
  }

  if (!row.LastName) {
    errors.push(
      "Last name is required."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Date of birth
  |--------------------------------------------------------------------------
  */

  if (!row.DateOfBirth) {
    errors.push(
      "Date of birth is required."
    );
  } else if (
    !isValidDateOfBirth(
      row.DateOfBirth
    )
  ) {
    errors.push(
      "Date of birth must use YYYY-MM-DD format and be a valid date."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Gender
  |--------------------------------------------------------------------------
  */

  if (!row.Gender) {
    errors.push(
      "Gender is required."
    );
  } else if (
    !ALLOWED_GENDERS.has(
      row.Gender
    )
  ) {
    errors.push(
      "Gender must be MALE or FEMALE."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Academic year
  |--------------------------------------------------------------------------
  */

  if (!row.AcademicYear) {
    errors.push(
      "Academic year is required."
    );
  } else if (
    !isValidAcademicYear(
      row.AcademicYear
    )
  ) {
    errors.push(
      "Academic year must use YYYY/YY format."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Stream
  |--------------------------------------------------------------------------
  */

  if (!row.Stream) {
    errors.push(
      "Stream is required."
    );
  } else if (
    !ALLOWED_STREAMS.has(
      row.Stream
    )
  ) {
    errors.push(
      "Stream must be NATURAL_SCIENCE."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Previous school
  |--------------------------------------------------------------------------
  */

  if (!row.PreviousSchool) {
    errors.push(
      "Previous school is required."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Location
  |--------------------------------------------------------------------------
  */

  if (!row.Region) {
    errors.push(
      "Region is required."
    );
  }

  if (!row.City) {
    errors.push(
      "City is required."
    );
  }

  if (!row.Woreda) {
    errors.push(
      "Woreda is required."
    );
  }

  return {
    rowNumber,
    valid: errors.length === 0,
    errors,
    data: row,
  };
}

/*
|--------------------------------------------------------------------------
| Parse and validate CSV
|--------------------------------------------------------------------------
*/

async function validateFreshmanEligibilityCsv(
  buffer
) {
  if (!buffer) {
    throw new Error(
      "CSV file is required."
    );
  }

  if (!Buffer.isBuffer(buffer)) {
    throw new Error(
      "Invalid CSV file data."
    );
  }

  const csvText =
    buffer.toString("utf8").replace(
      /^\uFEFF/,
      ""
    );

  if (!csvText.trim()) {
    throw new Error(
      "The uploaded CSV file is empty."
    );
  }

  let records;

  try {
    records = parse(csvText, {
      columns: true,
      skip_empty_lines: true,
      bom: true,
      trim: true,
      relax_column_count: false,
    });
  } catch (error) {
    throw new Error(
      `Unable to parse CSV file: ${error.message}`
    );
  }

  /*
  |--------------------------------------------------------------------------
  | We need to inspect the header separately.
  |--------------------------------------------------------------------------
  */

  const firstLine =
    csvText.split(/\r?\n/)[0] || "";

  const headerParts =
    firstLine
      .replace(/^\uFEFF/, "")
      .split(",");

  const headerResult =
    validateHeaders(
      headerParts.map(
        (header) =>
          header.trim()
      )
    );

  if (!headerResult.valid) {
    const messages = [];

    if (
      headerResult.missingHeaders
        .length
    ) {
      messages.push(
        `Missing required columns: ${headerResult.missingHeaders.join(", ")}`
      );
    }

    if (
      headerResult.unexpectedHeaders
        .length
    ) {
      messages.push(
        `Unexpected columns: ${headerResult.unexpectedHeaders.join(", ")}`
      );
    }

    throw new Error(
      messages.join(" ")
    );
  }

  if (!records.length) {
    throw new Error(
      "The CSV contains no student records."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Prevent excessive uploads
  |--------------------------------------------------------------------------
  |
  | This protects the API from accidentally receiving an enormous
  | student file.
  |
  |--------------------------------------------------------------------------
  */

  const MAX_ROWS = 10000;

  if (records.length > MAX_ROWS) {
    throw new Error(
      `CSV contains ${records.length} rows. Maximum allowed is ${MAX_ROWS}.`
    );
  }

  const seenNationalIds =
    new Set();

  const results = [];

  for (
    let index = 0;
    index < records.length;
    index += 1
  ) {
    const rowNumber =
      index + 2;

    const normalizedRow =
      normalizeRow(
        records[index]
      );

    const result =
      validateRow(
        normalizedRow,
        rowNumber,
        seenNationalIds
      );

    results.push(result);

    if (
      normalizedRow.NationalID
    ) {
      seenNationalIds.add(
        normalizedRow.NationalID
      );
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Check National IDs already stored in database
  |--------------------------------------------------------------------------
  */

  const validNationalIds =
    results
      .filter(
        (result) =>
          result.valid &&
          result.data.NationalID
      )
      .map(
        (result) =>
          result.data.NationalID
      );

  let existingNationalIds =
    new Set();

  if (validNationalIds.length) {
    const existing =
      await FreshmanEligibility.findAll(
        {
          where: {
            nationalId: {
              [Op.in]:
                validNationalIds,
            },
          },
          attributes: [
            "nationalId",
          ],
        }
      );

    existingNationalIds =
      new Set(
        existing.map(
          (record) =>
            record.nationalId
        )
      );
  }

  /*
  |--------------------------------------------------------------------------
  | Add database duplicate errors
  |--------------------------------------------------------------------------
  */

  for (const result of results) {
    if (
      !result.valid ||
      !result.data.NationalID
    ) {
      continue;
    }

    if (
      existingNationalIds.has(
        result.data.NationalID
      )
    ) {
      result.valid = false;

      result.errors.push(
        "This National ID already exists in the freshman eligibility database."
      );
    }
  }

  const validRows =
    results.filter(
      (result) =>
        result.valid
    );

  const invalidRows =
    results.filter(
      (result) =>
        !result.valid
    );

  return {
    totalRows:
      results.length,

    validRows:
      validRows.length,

    invalidRows:
      invalidRows.length,

    validRecords:
      validRows.map(
        (result) =>
          result.data
      ),

    errors:
      invalidRows.map(
        (result) => ({
          rowNumber:
            result.rowNumber,

          errors:
            result.errors,

          data:
            result.data,
        })
      ),
  };
}

/*
|--------------------------------------------------------------------------
| Import validated records
|--------------------------------------------------------------------------
|
| IMPORTANT:
|
| Import is atomic.
|
| If any database operation fails, the entire batch rolls back.
|
|--------------------------------------------------------------------------
*/

async function importFreshmanEligibilityRecords(
  records,
  importedBy
) {
  if (
    !Array.isArray(records) ||
    !records.length
  ) {
    throw new Error(
      "There are no valid records to import."
    );
  }

  const transaction =
    await sequelize.transaction();

  try {
    /*
    |--------------------------------------------------------------------------
    | Re-check National IDs inside the transaction.
    |--------------------------------------------------------------------------
    |
    | This protects against another administrator importing the same
    | National ID after the preview was generated.
    |
    |--------------------------------------------------------------------------
    */

    const nationalIds =
      records.map(
        (record) =>
          normalizeNationalId(
            record.NationalID
          )
      );

    if (nationalIds.some((value) => !isValidFAN(value))) {
      throw new Error("Every NationalID must be a FAN containing exactly 12 digits.");
    }

    const duplicatesInRequest =
      nationalIds.filter(
        (value, index) =>
          nationalIds.indexOf(
            value
          ) !== index
      );

    if (
      duplicatesInRequest.length
    ) {
      throw new Error(
        `Duplicate National IDs found in the import request: ${[
          ...new Set(
            duplicatesInRequest
          ),
        ].join(", ")}`
      );
    }

    const existing =
      await FreshmanEligibility.findAll(
        {
          where: {
            nationalId: {
              [Op.in]:
                nationalIds,
            },
          },
          attributes: [
            "nationalId",
          ],
          transaction,
          lock:
            transaction.LOCK.UPDATE,
        }
      );

    if (existing.length) {
      const existingIds =
        existing.map(
          (record) =>
            record.nationalId
        );

      throw new Error(
        `These National IDs already exist and were not imported: ${existingIds.join(", ")}`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Build official records
    |--------------------------------------------------------------------------
    */


      /*
      |--------------------------------------------------------------------------
      | Build official records
      |--------------------------------------------------------------------------
      */

      const rows = records.map((record) => ({
        nationalId: normalizeNationalId(
          record.NationalID
        ),

        firstName: clean(
          record.FirstName
        ),

        middleName: clean(
          record.MiddleName
        ),

        lastName: clean(
          record.LastName
        ),

        dateOfBirth: clean(
          record.DateOfBirth
        ),

        gender: normalizeGender(
          record.Gender
        ),

        academicYear: clean(
          record.AcademicYear
        ),

        stream: normalizeStream(
          record.Stream
        ),

        previousSchool: clean(
          record.PreviousSchool
        ),

        region: clean(
          record.Region
        ),

        city: clean(
          record.City
        ),

        woreda: clean(
          record.Woreda
        ),

        registrationStatus: "ELIGIBLE",

        importedBy: importedBy || null,

        lastUpdatedBy: importedBy || null,

        importedAt: new Date(),
      }));

      /*
      |--------------------------------------------------------------------------
      | Determine ID year prefixes
      |--------------------------------------------------------------------------
      */

      function getStudentIdYearPrefix(row) {
        const match = /^(\d{4})/.exec(
          String(row.academicYear || "").trim()
        );

        if (!match) {
          throw new Error(
            `Invalid academic year for ${row.nationalId}: ${row.academicYear}`
          );
        }

        return match[1];
      }

      const yearPrefixes = [
        ...new Set(
          rows.map(getStudentIdYearPrefix)
        ),
      ].sort();

      /*
      |--------------------------------------------------------------------------
      | Lock each year's Student ID sequence
      |--------------------------------------------------------------------------
      |
      | This prevents two simultaneous imports for the same year
      | from allocating the same next sequence number.
      |
      */

      for (const yearPrefix of yearPrefixes) {
        await sequelize.query(
          "SELECT pg_advisory_xact_lock(19783, hashtext(:lockKey))",
          {
            replacements: {
              lockKey: `MAU-${yearPrefix}`,
            },
            transaction,
          }
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Assign alphabetically ordered Student IDs
      |--------------------------------------------------------------------------
      |
      | Existing Student IDs are never reassigned.
      | Each new batch is sorted by first name, middle name,
      | last name, then National ID for deterministic ordering.
      |
      */

      for (const yearPrefix of yearPrefixes) {
      /*
|--------------------------------------------------------------------------
| Read existing IDs from the eligibility table
|--------------------------------------------------------------------------
*/

const existingEligibilityRecords =
  await FreshmanEligibility.findAll({
    where: {
      studentId: {
        [Op.like]: `MAU-${yearPrefix}-%`,
      },
    },

    attributes: ["studentId"],

    transaction,

    lock: transaction.LOCK.UPDATE,
  });

/*
|--------------------------------------------------------------------------
| Also read IDs from the actual Student table
|--------------------------------------------------------------------------
*/

const existingStudentRecords =
  await Student.findAll({
    where: {
      studentId: {
        [Op.like]: `MAU-${yearPrefix}-%`,
      },
    },

    attributes: ["studentId"],

    transaction,

    lock: transaction.LOCK.UPDATE,
  });

/*
|--------------------------------------------------------------------------
| Determine the highest existing sequence
|--------------------------------------------------------------------------
*/

const existingRecords = [
  ...existingEligibilityRecords,
  ...existingStudentRecords,
];

let highestSequence = 0;

        for (const record of existingRecords) {
          const match = new RegExp(
            `^MAU-${yearPrefix}-(\\d+)$`
          ).exec(
            String(record.studentId || "")
          );

          if (match) {
            highestSequence = Math.max(
              highestSequence,
              Number(match[1])
            );
          }
        }

        const batch = rows
          .filter(
            (row) =>
              getStudentIdYearPrefix(row) ===
              yearPrefix
          )
          .sort((a, b) => {
            return (
              a.firstName.localeCompare(
                b.firstName,
                "en",
                { sensitivity: "base" }
              ) ||

              a.middleName.localeCompare(
                b.middleName,
                "en",
                { sensitivity: "base" }
              ) ||

              a.lastName.localeCompare(
                b.lastName,
                "en",
                { sensitivity: "base" }
              ) ||

              a.nationalId.localeCompare(
                b.nationalId
              )
            );
          });

        for (const row of batch) {
          highestSequence += 1;

          row.studentId =
            `MAU-${yearPrefix}-${String(
              highestSequence
            ).padStart(5, "0")}`;
        }
      }

    const created =
      await FreshmanEligibility.bulkCreate(
        rows,
        {
          transaction,
          validate: true,
        }
      );

    await transaction.commit();

    return created;
  } catch (error) {
    await transaction.rollback();

    throw error;
  }
}

module.exports = {
  REQUIRED_HEADERS,
  validateFreshmanEligibilityCsv,
  importFreshmanEligibilityRecords,
};
