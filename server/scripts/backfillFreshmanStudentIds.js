const sequelize = require("../config/database");
const FreshmanEligibility = require("../models/FreshmanEligibility");

function clean(value) {
  if (
    value === undefined ||
    value === null
  ) {
    return "";
  }

  return String(value).trim();
}

function extractAdmissionYear(
  academicYear
) {
  const value = clean(academicYear);

  const match =
    value.match(/^(\d{4})/);

  if (!match) {
    throw new Error(
      `Invalid academic year: ${value}`
    );
  }

  return match[1];
}

function compareStudentNames(a, b) {
  const aFirst = clean(a.firstName);
  const bFirst = clean(b.firstName);

  const firstResult =
    aFirst.localeCompare(
      bFirst,
      undefined,
      {
        sensitivity: "base",
      }
    );

  if (firstResult !== 0) {
    return firstResult;
  }

  const aMiddle = clean(a.middleName);
  const bMiddle = clean(b.middleName);

  const middleResult =
    aMiddle.localeCompare(
      bMiddle,
      undefined,
      {
        sensitivity: "base",
      }
    );

  if (middleResult !== 0) {
    return middleResult;
  }

  const aLast = clean(a.lastName);
  const bLast = clean(b.lastName);

  const lastResult =
    aLast.localeCompare(
      bLast,
      undefined,
      {
        sensitivity: "base",
      }
    );

  if (lastResult !== 0) {
    return lastResult;
  }

  return clean(a.nationalId).localeCompare(
    clean(b.nationalId),
    undefined,
    {
      sensitivity: "base",
    }
  );
}

async function main() {
  const transaction =
    await sequelize.transaction();

  try {
    console.log(
      "========================================"
    );

    console.log(
      " Freshman Student ID Backfill"
    );

    console.log(
      "========================================"
    );

    const allRecords =
      await FreshmanEligibility.findAll({
        order: [
          ["academicYear", "ASC"],
          ["firstName", "ASC"],
          ["middleName", "ASC"],
          ["lastName", "ASC"],
          ["nationalId", "ASC"],
        ],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

    if (allRecords.length === 0) {
      console.log(
        "No freshman eligibility records found."
      );

      await transaction.commit();

      return;
    }

    /*
    |--------------------------------------------------------------------------
    | Safety check
    |--------------------------------------------------------------------------
    | This script is intended for the first Student ID rollout.
    | We do not overwrite an ID that was already assigned.
    |--------------------------------------------------------------------------
    */

    const existingIds =
      allRecords.filter(
        (record) =>
          clean(record.studentId)
      );

    if (existingIds.length > 0) {
      console.log(
        "Some records already have Student IDs."
      );

      console.log(
        "No existing Student IDs were changed."
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Group by academic year
    |--------------------------------------------------------------------------
    */

    const groupedByYear = new Map();

    for (const record of allRecords) {
      const year =
        extractAdmissionYear(
          record.academicYear
        );

      if (
        !groupedByYear.has(year)
      ) {
        groupedByYear.set(
          year,
          []
        );
      }

      groupedByYear
        .get(year)
        .push(record);
    }

    /*
    |--------------------------------------------------------------------------
    | Process each admission year
    |--------------------------------------------------------------------------
    */

    for (
      const [
        admissionYear,
        records,
      ] of groupedByYear
    ) {
      records.sort(
        compareStudentNames
      );

      /*
      |--------------------------------------------------------------
      | Find highest existing sequence
      |--------------------------------------------------------------
      */

      let highestSequence = 0;

      for (const record of records) {
        const currentId =
          clean(record.studentId);

        if (!currentId) {
          continue;
        }

        const prefix =
          `MAU-${admissionYear}-`;

        if (
          currentId.startsWith(prefix)
        ) {
          const suffix =
            currentId.slice(
              prefix.length
            );

          const sequence =
            Number(suffix);

          if (
            Number.isInteger(
              sequence
            ) &&
            sequence > highestSequence
          ) {
            highestSequence =
              sequence;
          }
        }
      }

      /*
      |--------------------------------------------------------------
      | Assign missing IDs
      |--------------------------------------------------------------
      */

      for (const record of records) {
        if (
          clean(record.studentId)
        ) {
          continue;
        }

        highestSequence += 1;

        const studentId =
          `MAU-${admissionYear}-${String(
            highestSequence
          ).padStart(5, "0")}`;

        record.studentId =
          studentId;

        await record.save({
          transaction,
        });

        console.log(
          `${record.firstName} ${record.middleName} ${record.lastName}`
        );

        console.log(
          `  → ${studentId}`
        );
      }
    }

    await transaction.commit();

    console.log(
      "========================================"
    );

    console.log(
      " Student ID Backfill Complete"
    );

    console.log(
      "========================================"
    );
  } catch (error) {
    await transaction.rollback();

    console.error(
      "Student ID backfill failed:"
    );

    console.error(error);

    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();