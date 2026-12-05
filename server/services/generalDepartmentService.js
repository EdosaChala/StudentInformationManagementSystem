const { Op } = require("sequelize");

const College = require("../models/College");
const Department = require("../models/Department");
const User = require("../models/User");
const Program = require("../models/Program");
const { getFreshmanProgression } = require("./freshmanProgressionService");

const GENERAL_DEPARTMENT_CODE = "GENERAL";
const GENERAL_DEPARTMENT_NAME = "General Department";
const GENERAL_COLLEGE_CODE = "GENERAL";
const GENERAL_COLLEGE_NAME = "General College";

function transactionOptions(transaction) {
  return transaction ? { transaction } : undefined;
}

/**
 * Return the system department used by newly approved freshmen.
 * It is created once and then reused for every freshman cohort.
 */
async function ensureGeneralDepartment(transaction = null) {
  const options = transactionOptions(transaction);

  let college = await College.findOne({
    where: { code: GENERAL_COLLEGE_CODE },
    ...options,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });
  if (!college) {
    college = await College.findOne({
      where: { name: GENERAL_COLLEGE_NAME },
      ...options,
      lock: transaction ? transaction.LOCK.UPDATE : undefined,
    });
  }
  if (!college) {
    college = await College.create(
      {
        code: GENERAL_COLLEGE_CODE,
        name: GENERAL_COLLEGE_NAME,
        description: "System college for temporary freshman placement.",
        status: "ACTIVE",
      },
      options || {}
    );
  } else {
    college.code = GENERAL_COLLEGE_CODE;
    college.name = GENERAL_COLLEGE_NAME;
    college.description = college.description || "System college for temporary freshman placement.";
    college.status = "ACTIVE";
    await college.save(options || {});
  }

  let department = await Department.findOne({
    where: {
      [Op.or]: [
        { code: GENERAL_DEPARTMENT_CODE },
        { name: GENERAL_DEPARTMENT_NAME },
      ],
    },
    ...options,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });

  if (department) {
    department.collegeId = college.id;
    department.code = GENERAL_DEPARTMENT_CODE;
    department.name = GENERAL_DEPARTMENT_NAME;
    department.description = department.description ||
      "Temporary department for approved freshmen during their first academic year.";
    department.status = "ACTIVE";
    await department.save(options || {});
    return department;
  }

  department = await Department.create(
    {
      collegeId: college.id,
      code: GENERAL_DEPARTMENT_CODE,
      name: GENERAL_DEPARTMENT_NAME,
      description:
        "Temporary department for approved freshmen during their first academic year.",
      status: "ACTIVE",
    },
    options || {}
  );

  return department;
}

async function assignUserToGeneralDepartment(user, transaction = null) {
  if (!user) return null;

  const department = await ensureGeneralDepartment(transaction);
  user.departmentId = department.id;
  await user.save(transactionOptions(transaction) || {});
  return department;
}

/**
 * A student is ready for permanent department membership only after
 * all required Semester I freshman courses are approved, the freshman
 * GPA meets the gender-specific threshold, and no more than two courses
 * remain failed.
 */
async function hasCompletedFirstYear(studentId, transaction = null) {
  const progression = await getFreshmanProgression(studentId, { transaction });
  return progression.academicallyEligible === true;
}

async function promoteStudentToProgramDepartmentIfEligible(
  student,
  transaction = null
) {
  if (!student?.programId || !student.userId) return false;

  const completed = await hasCompletedFirstYear(
    student.id,
    transaction
  );

  if (!completed) return false;

  const program = await Program.findByPk(
    student.programId,
    transactionOptions(transaction) || {}
  );

  if (!program?.departmentId) return false;

  const user = await User.findByPk(
    student.userId,
    transactionOptions(transaction) || {}
  );

  if (!user) return false;

  user.departmentId = program.departmentId;
  await user.save(transactionOptions(transaction) || {});
  return true;
}

module.exports = {
  GENERAL_DEPARTMENT_CODE,
  GENERAL_DEPARTMENT_NAME,
  ensureGeneralDepartment,
  assignUserToGeneralDepartment,
  hasCompletedFirstYear,
  promoteStudentToProgramDepartmentIfEligible,
};
