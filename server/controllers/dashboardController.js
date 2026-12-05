const { Op } = require("sequelize");

const {
  User,
  Student,
  Course,
  Enrollment,
  Grade
} = require("../models");
const {
  syncStudentCourseSlipEnrollments,
} = require("../services/courseSlipEnrollmentService");
const { getRoleDashboardWork } = require("../services/dashboardWorkService");

function calculateGPA(enrollments) {
  let totalQualityPoints = 0;
  let totalCredits = 0;

  for (const enrollment of enrollments) {
    if (enrollment.grade?.gradeStatus !== "APPROVED" || !enrollment.course) {
      continue;
    }

    const credits = Number(
      enrollment.course.creditHours
    );

    const gradePoints = Number(
      enrollment.grade.gradePoints
    );

    if (
      Number.isFinite(credits) &&
      Number.isFinite(gradePoints)
    ) {
      totalQualityPoints += credits * gradePoints;
      totalCredits += credits;
    }
  }

  if (totalCredits === 0) {
    return 0;
  }

  return Number(
    (totalQualityPoints / totalCredits).toFixed(2)
  );
}

function getActivityBuckets(period, now = new Date()) {
  const count = period === "day" ? 7 : period === "year" ? 5 : 7;

  return Array.from({ length: count }, (_, index) => {
    const offset = count - index - 1;
    let date;

    if (period === "day") {
      date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    } else if (period === "year") {
      date = new Date(now.getFullYear() - offset, 0, 1);
    } else {
      date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const key = period === "day"
      ? `${year}-${month}-${day}`
      : period === "year"
        ? String(year)
        : `${year}-${month}`;
    const label = period === "day"
      ? date.toLocaleDateString("en-US", { weekday: "short" })
      : period === "year"
        ? String(year)
        : date.toLocaleDateString("en-US", { month: "short" });

    return {
      key,
      label,
      students: 0,
      courses: 0,
      enrollments: 0,
      users: 0,
      grades: 0,
    };
  });
}

function activityKey(value, period) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  if (period === "day") return `${year}-${month}-${day}`;
  if (period === "year") return String(year);
  return `${year}-${month}`;
}

function addActivityCounts(buckets, period, field, rows) {
  const bucketMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  rows.forEach((row) => {
    const bucket = bucketMap.get(activityKey(row.createdAt, period));
    if (bucket) bucket[field] += 1;
  });
}

async function getAdminActivity(period) {
  const buckets = getActivityBuckets(period);
  const startDate = new Date(`${buckets[0].key}${period === "day" ? "T00:00:00" : period === "month" ? "-01T00:00:00" : "-01-01T00:00:00"}`);
  const where = {
    createdAt: {
      [Op.gte]: startDate,
    },
  };

  const [students, courses, enrollments, users, grades] = await Promise.all([
    Student.findAll({ attributes: ["createdAt"], where, raw: true }),
    Course.findAll({ attributes: ["createdAt"], where, raw: true }),
    Enrollment.findAll({ attributes: ["createdAt"], where, raw: true }),
    User.findAll({ attributes: ["createdAt"], where, raw: true }),
    Grade.findAll({ attributes: ["createdAt"], where, raw: true }),
  ]);

  addActivityCounts(buckets, period, "students", students);
  addActivityCounts(buckets, period, "courses", courses);
  addActivityCounts(buckets, period, "enrollments", enrollments);
  addActivityCounts(buckets, period, "users", users);
  addActivityCounts(buckets, period, "grades", grades);

  return buckets.map(({ key, ...bucket }) => bucket);
}

async function getDashboard(req, res) {
  try {
    const role = req.user.role;
    const roleDashboard = await getRoleDashboardWork(req.user);
    const response = {
      role,
      summary: roleDashboard.summary,
      work: roleDashboard.work,
    };

    // ==========================================
    // ADMIN / REGISTRAR / DEPARTMENT HEAD
    // ==========================================

    if (role === "ADMIN" || role === "REGISTRAR") {
      const recentEnrollments =
        await Enrollment.findAll({
          limit: 5,
          order: [
            ["createdAt", "DESC"]
          ],
          include: [
            {
              model: Student,
              as: "student",
              attributes: [
                "id",
                "studentId",
                "firstName",
                "lastName"
              ]
            },
            {
              model: Course,
              as: "course",
              attributes: [
                "id",
                "courseCode",
                "courseName"
              ]
            }
          ]
        });

      response.academic = {
        recentEnrollments
      };
    }

    if (role === "ADMIN") {
      const requestedPeriod = String(req.query.period || "month").toLowerCase();
      const period = ["day", "month", "year"].includes(requestedPeriod)
        ? requestedPeriod
        : "month";

      response.activity = {
        period,
        buckets: await getAdminActivity(period),
      };
    }

    // ==========================================
    // LECTURE
    // ==========================================

    if (role === "LECTURE") {
      response.faculty = roleDashboard.work?.faculty || {
        assignedCourses: [],
        assignedCourseCount: 0,
        enrolledStudentCount: 0,
        gradesEntered: 0,
      };
    }

    // ==========================================
    // STUDENT
    // ==========================================

    if (role === "STUDENT") {
      const student =
        await Student.findOne({
          where: {
            userId: req.user.id
          }
        });

      if (!student) {
        response.student = {
          linked: false,
          message:
            "Student profile is not linked to this user account."
        };
      } else {
        await syncStudentCourseSlipEnrollments(student.id);
        const enrollments =
          await Enrollment.findAll({
            where: {
              studentId: student.id
            },
            include: [
              {
                model: Course,
                as: "course",
                attributes: [
                  "id",
                  "courseCode",
                  "courseName",
                  "creditHours"
                ]
              },
              {
                model: Grade,
                as: "grade",
                required: false,
                attributes: [
                  "letterGrade",
                  "gradePoints",
                  "gradeStatus",
                  "dateAwarded"
                ]
              }
            ],
            order: [
              ["year", "DESC"],
              ["id", "DESC"]
            ]
          });

        const studentWork = roleDashboard.work?.student || {};
        const currentCourses = studentWork.currentCourses || [];
        const currentTerm = studentWork.currentTerm || null;

        const gradedCourses =
          enrollments.filter(
            (enrollment) =>
              enrollment.grade?.gradeStatus === "APPROVED"
          );

        response.student = {
          linked: true,

          profile: {
            id: student.id,
            studentId: student.studentId,
            firstName: student.firstName,
            lastName: student.lastName
          },

          currentCourseCount:
            currentCourses.length,

          currentTerm,

          totalCourseCount:
            enrollments.length,

          gradedCourseCount:
            gradedCourses.length,

          cumulativeGPA:
            calculateGPA(enrollments),

          recentCourses: currentCourses.map((item) => ({
            course: {
              id: item.id,
              courseCode: item.courseCode,
              courseName: item.courseName,
              creditHours: item.creditHours,
            },
            semester: currentTerm?.semester || "—",
            year: currentTerm?.academicYear || "—",
            sectionCode: item.sectionCode,
            grade: item.gradeStatus === "APPROVED"
              ? { letterGrade: item.letterGrade, gradePoints: item.gradePoints, gradeStatus: item.gradeStatus }
              : null,
            gradeStatus: item.gradeStatus,
          })),
        };
      }
    }

    return res.status(200).json(
      response
    );
  } catch (error) {
    console.error(
      "Dashboard error:",
      error.message
    );

    return res.status(500).json({
      message:
        "Failed to load dashboard data."
    });
  }
}

module.exports = {
  getDashboard
};
