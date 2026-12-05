const { Op } = require("sequelize");
const {
  AcademicTerm,
  CourseSlip,
  CourseSlipBatch,
  CourseSlipItem,
  Enrollment,
} = require("../models");

/**
 * Treat every course on a student's generated, non-cancelled course slip as
 * an enrollment. Rows are created with no section because slips are curriculum
 * assignments rather than a student's manual section selection.
 */
async function syncStudentCourseSlipEnrollments(studentId, transaction) {
  const slips = await CourseSlip.findAll({
    where: { studentId },
    attributes: ["id", "generatedAt"],
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        attributes: ["id", "status", "yearLevel"],
        required: true,
        where: { status: { [Op.ne]: "CANCELLED" } },
        include: [
          {
            model: AcademicTerm,
            as: "academicTerm",
            attributes: ["academicYear", "semester"],
            required: true,
          },
        ],
      },
      {
        model: CourseSlipItem,
        as: "items",
        attributes: ["courseId"],
        required: true,
      },
    ],
    transaction,
  });

  const desired = new Map();
  for (const slip of slips) {
    const term = slip.batch?.academicTerm;
    if (!term?.academicYear || !term?.semester) continue;

    for (const item of slip.items || []) {
      const courseId = Number(item.courseId);
      if (!Number.isInteger(courseId) || courseId <= 0) continue;
      const key = `${term.academicYear}|${term.semester}|${courseId}`;
      if (!desired.has(key)) {
        desired.set(key, {
          studentId: Number(studentId),
          courseId,
          year: Number(slip.batch.yearLevel),
          semester: term.semester,
          status: "ENROLLED",
          courseSectionId: null,
          enrollmentDate: slip.generatedAt || new Date(),
        });
      }
    }
  }

  if (desired.size === 0) return { createdCount: 0 };

  const rows = [...desired.values()];
  const existing = await Enrollment.findAll({
    where: {
      studentId: Number(studentId),
      courseId: { [Op.in]: [...new Set(rows.map((row) => row.courseId))] },
      year: { [Op.in]: [...new Set(rows.map((row) => row.year))] },
      semester: { [Op.in]: [...new Set(rows.map((row) => row.semester))] },
      status: { [Op.in]: ["ENROLLED", "COMPLETED"] },
    },
    attributes: ["courseId", "year", "semester"],
    transaction,
  });

  const existingKeys = new Set(
    existing.map((row) => `${row.year}|${row.semester}|${row.courseId}`)
  );
  const missing = rows.filter(
    (row) => !existingKeys.has(`${row.year}|${row.semester}|${row.courseId}`)
  );

  if (missing.length) {
    await Enrollment.bulkCreate(missing, { transaction });
  }

  return { createdCount: missing.length };
}

async function syncCourseSlipEnrollmentsForCourses(courseIds) {
  const normalizedCourseIds = [...new Set(
    (courseIds || [])
      .map(Number)
      .filter((id) => Number.isInteger(id) && id > 0)
  )];
  if (normalizedCourseIds.length === 0) return { createdCount: 0 };

  const slips = await CourseSlip.findAll({
    attributes: ["studentId"],
    include: [
      {
        model: CourseSlipBatch,
        as: "batch",
        attributes: ["id"],
        required: true,
        where: { status: { [Op.ne]: "CANCELLED" } },
      },
      {
        model: CourseSlipItem,
        as: "items",
        attributes: ["courseId"],
        required: true,
        where: { courseId: { [Op.in]: normalizedCourseIds } },
      },
    ],
  });

  const studentIds = [...new Set(slips.map((slip) => Number(slip.studentId)))];
  let createdCount = 0;
  for (const studentId of studentIds) {
    const result = await syncStudentCourseSlipEnrollments(studentId);
    createdCount += result.createdCount;
  }
  return { createdCount };
}

module.exports = {
  syncStudentCourseSlipEnrollments,
  syncCourseSlipEnrollmentsForCourses,
};
