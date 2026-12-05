const {
  Student,
  Course,
  Enrollment,
  Grade,
  User,
  Graduation,
} = require("../models");

/*
|--------------------------------------------------------------------------
| REPORT CONSTANTS
|--------------------------------------------------------------------------
*/

const GRADE_ORDER = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D",
  "F",
];

const SEMESTER_ORDER = {
  I: 1,
  II: 2,
  III: 3,
};

/*
|--------------------------------------------------------------------------
| COURSE CREDITS
|--------------------------------------------------------------------------
|
| New SIMS structure:
|   credits
|
| Legacy compatibility:
|   creditHours
|--------------------------------------------------------------------------
*/

function getCourseCredits(course) {
  const credits = Number(
    course?.credits
  );

  if (
    Number.isFinite(credits) &&
    credits > 0
  ) {
    return credits;
  }

  const creditHours = Number(
    course?.creditHours
  );

  if (
    Number.isFinite(creditHours) &&
    creditHours > 0
  ) {
    return creditHours;
  }

  return 0;
}

/*
|--------------------------------------------------------------------------
| GET REPORTS
|--------------------------------------------------------------------------
|
| GET /api/reports
|--------------------------------------------------------------------------
*/

async function getReports(req, res) {
  try {
    const approvedGradesOnly = ["ADMIN", "REGISTRAR"].includes(req.user?.role);
    const approvedGradeFilter = approvedGradesOnly ? { gradeStatus: "APPROVED" } : {};
    /*
    |--------------------------------------------------------------------------
    | BASIC COUNTS + DATA
    |--------------------------------------------------------------------------
    */

    const [
      totalStudents,
      activeStudents,
      graduatedStudents,
      inactiveStudents,

      totalCourses,
      activeCourses,

      totalEnrollments,
      currentEnrollments,

      totalGrades,

      activeUsers,

      allGrades,
      allEnrollments,
      allStudents,
      allCourses,

      graduationApplications,
      graduationApproved,
      graduationCompleted,
    ] = await Promise.all([
      /*
      |--------------------------------------------------------------------------
      | STUDENTS
      |--------------------------------------------------------------------------
      */

      Student.count(),

      Student.count({
        where: {
          status: "ACTIVE",
        },
      }),

      Student.count({
        where: {
          status: "GRADUATED",
        },
      }),

      Student.count({
        where: {
          status: "INACTIVE",
        },
      }),

      /*
      |--------------------------------------------------------------------------
      | COURSES
      |--------------------------------------------------------------------------
      */

      Course.count(),

      Course.count({
        where: {
          status: "ACTIVE",
        },
      }),

      /*
      |--------------------------------------------------------------------------
      | ENROLLMENTS
      |--------------------------------------------------------------------------
      */

      Enrollment.count(),

      Enrollment.count({
        where: {
          status: "ENROLLED",
        },
      }),

      /*
      |--------------------------------------------------------------------------
      | GRADES
      |--------------------------------------------------------------------------
      */

      Grade.count({ where: approvedGradeFilter }),

      /*
      |--------------------------------------------------------------------------
      | USERS
      |--------------------------------------------------------------------------
      */

      User.count({
        where: {
          isActive: true,
        },
      }),

      /*
      |--------------------------------------------------------------------------
      | ALL GRADES
      |--------------------------------------------------------------------------
      */

      Grade.findAll({
        where: approvedGradeFilter,
        attributes: [
          "id",
          "letterGrade",
          "gradePoints",
          "dateAwarded",
        ],
        raw: true,
      }),

      /*
      |--------------------------------------------------------------------------
      | ALL ENROLLMENTS
      |--------------------------------------------------------------------------
      */

      Enrollment.findAll({
        attributes: [
          "id",
          "studentId",
          "courseId",
          "semester",
          "year",
          "status",
        ],

        include: [
          {
            model: Course,
            as: "course",

            attributes: [
              "id",
              "courseCode",
              "courseName",
              "department",
              "credits",
              "creditHours",
              "status",
            ],
          },

          {
            model: Grade,
            as: "grade",
            required: false,
            where: approvedGradeFilter,

            attributes: [
              "id",
              "letterGrade",
              "gradePoints",
              "dateAwarded",
            ],
          },
        ],
      }),

      /*
      |--------------------------------------------------------------------------
      | ALL STUDENTS
      |--------------------------------------------------------------------------
      */

      Student.findAll({
        attributes: [
          "id",
          "studentId",
          "firstName",
          "lastName",
          "status",
        ],
        raw: true,
      }),

      /*
      |--------------------------------------------------------------------------
      | ALL COURSES
      |--------------------------------------------------------------------------
      */

      Course.findAll({
        attributes: [
          "id",
          "courseCode",
          "courseName",
          "department",
          "credits",
          "creditHours",
          "status",
        ],
        raw: true,
      }),

      /*
      |--------------------------------------------------------------------------
      | GRADUATION APPLICATIONS
      |--------------------------------------------------------------------------
      */

      Graduation
        ? Graduation.count()
        : 0,

      Graduation
        ? Graduation.count({
            where: {
              status: "APPROVED",
            },
          })
        : 0,

      Graduation
        ? Graduation.count({
            where: {
              status: "COMPLETED",
            },
          })
        : 0,
    ]);

    /*
    |--------------------------------------------------------------------------
    | GRADE DISTRIBUTION
    |--------------------------------------------------------------------------
    */

    const gradeCounts = {};

    for (
      const grade of GRADE_ORDER
    ) {
      gradeCounts[grade] = 0;
    }

    for (
      const grade of allGrades
    ) {
      const letter =
        String(
          grade.letterGrade || ""
        ).trim();

      if (
        gradeCounts[letter] !==
        undefined
      ) {
        gradeCounts[letter] += 1;
      }
    }

    const gradeDistribution =
      GRADE_ORDER.map(
        (letterGrade) => ({
          letterGrade,
          count:
            gradeCounts[
              letterGrade
            ] || 0,
        })
      );

    /*
    |--------------------------------------------------------------------------
    | GRADE POINT SUMMARY
    |--------------------------------------------------------------------------
    */

    const validGradePoints =
      allGrades
        .map(
          (grade) =>
            Number(
              grade.gradePoints
            )
        )
        .filter(
          (value) =>
            Number.isFinite(
              value
            )
        );

    const averageGradePoints =
      validGradePoints.length > 0
        ? validGradePoints.reduce(
            (sum, value) =>
              sum + value,
            0
          ) /
          validGradePoints.length
        : 0;

    /*
    |--------------------------------------------------------------------------
    | WEIGHTED GPA
    |--------------------------------------------------------------------------
    */

    let totalQualityPoints = 0;
    let totalGradedCredits = 0;

    for (
      const enrollment of allEnrollments
    ) {
      const grade =
        enrollment.grade;

      const course =
        enrollment.course;

      if (
        !grade ||
        !course
      ) {
        continue;
      }

      const gradePoints =
        Number(
          grade.gradePoints
        );

      const credits =
        getCourseCredits(
          course
        );

      if (
        !Number.isFinite(
          gradePoints
        ) ||
        !Number.isFinite(
          credits
        ) ||
        credits <= 0
      ) {
        continue;
      }

      totalQualityPoints +=
        gradePoints *
        credits;

      totalGradedCredits +=
        credits;
    }

    const cumulativeGPA =
      totalGradedCredits > 0
        ? totalQualityPoints /
          totalGradedCredits
        : 0;

    /*
    |--------------------------------------------------------------------------
    | ENROLLMENTS BY SEMESTER
    |--------------------------------------------------------------------------
    */

    const semesterMap = {};

    for (
      const enrollment of allEnrollments
    ) {
      const year =
        enrollment.year ??
        "Unknown";

      const semester =
        enrollment.semester ??
        "Unknown";

      const key =
        `${year}-${semester}`;

      if (
        !semesterMap[key]
      ) {
        semesterMap[key] = {
          year,
          semester,
          count: 0,
        };
      }

      semesterMap[key].count +=
        1;
    }

    const enrollmentBySemester =
      Object.values(
        semesterMap
      ).sort(
        (a, b) => {
          const yearA =
            Number(a.year);

          const yearB =
            Number(b.year);

          if (
            Number.isFinite(
              yearA
            ) &&
            Number.isFinite(
              yearB
            ) &&
            yearA !== yearB
          ) {
            return (
              yearA -
              yearB
            );
          }

          if (
            Number.isFinite(
              yearA
            ) &&
            !Number.isFinite(
              yearB
            )
          ) {
            return -1;
          }

          if (
            !Number.isFinite(
              yearA
            ) &&
            Number.isFinite(
              yearB
            )
          ) {
            return 1;
          }

          return (
            (
              SEMESTER_ORDER[
                a.semester
              ] || 999
            ) -
            (
              SEMESTER_ORDER[
                b.semester
              ] || 999
            )
          );
        }
      );

    /*
    |--------------------------------------------------------------------------
    | STUDENT STATUS
    |--------------------------------------------------------------------------
    */

    const studentStatusMap = {
      ACTIVE: 0,
      INACTIVE: 0,
      GRADUATED: 0,
    };

    for (
      const student of allStudents
    ) {
      const status =
        String(
          student.status || ""
        ).toUpperCase();

      if (
        studentStatusMap[
          status
        ] !== undefined
      ) {
        studentStatusMap[
          status
        ] += 1;
      }
    }

    const studentStatus =
      Object.entries(
        studentStatusMap
      ).map(
        ([status, count]) => ({
          status,
          count,
        })
      );

    /*
    |--------------------------------------------------------------------------
    | COURSES BY DEPARTMENT
    |--------------------------------------------------------------------------
    */

    const departmentMap = {};

    for (
      const course of allCourses
    ) {
      const department =
        course.department ||
        "Unknown";

      if (
        !departmentMap[
          department
        ]
      ) {
        departmentMap[
          department
        ] = 0;
      }

      departmentMap[
        department
      ] += 1;
    }

    const coursesByDepartment =
      Object.entries(
        departmentMap
      )
        .map(
          ([department, count]) => ({
            department,
            count,
          })
        )
        .sort(
          (a, b) =>
            b.count -
            a.count
        );

    /*
    |--------------------------------------------------------------------------
    | MOST ENROLLED COURSES
    |--------------------------------------------------------------------------
    */

    const courseEnrollmentMap =
      {};

    for (
      const enrollment of allEnrollments
    ) {
      const course =
        enrollment.course;

      if (!course) {
        continue;
      }

      const courseId =
        Number(course.id);

      if (
        !courseEnrollmentMap[
          courseId
        ]
      ) {
        courseEnrollmentMap[
          courseId
        ] = {
          courseId,

          courseCode:
            course.courseCode,

          courseName:
            course.courseName,

          department:
            course.department,

          credits:
            getCourseCredits(
              course
            ),

          enrollmentCount: 0,
        };
      }

      courseEnrollmentMap[
        courseId
      ].enrollmentCount += 1;
    }

    const mostEnrolledCourses = Object.values(courseEnrollmentMap).sort(
      (a, b) => b.enrollmentCount - a.enrollmentCount
    );

    /*
    |--------------------------------------------------------------------------
    | ENROLLMENT STATUS
    |--------------------------------------------------------------------------
    */

    const enrollmentStatusMap =
      {};

    for (
      const enrollment of allEnrollments
    ) {
      const status =
        String(
          enrollment.status ||
            "UNKNOWN"
        ).toUpperCase();

      if (
        !enrollmentStatusMap[
          status
        ]
      ) {
        enrollmentStatusMap[
          status
        ] = 0;
      }

      enrollmentStatusMap[
        status
      ] += 1;
    }

    const enrollmentStatus =
      Object.entries(
        enrollmentStatusMap
      )
        .map(
          ([status, count]) => ({
            status,
            count,
          })
        )
        .sort(
          (a, b) =>
            b.count -
            a.count
        );

    /*
    |--------------------------------------------------------------------------
    | COURSE CREDIT SUMMARY
    |--------------------------------------------------------------------------
    */

    const totalCourseCredits =
      allCourses.reduce(
        (total, course) =>
          total +
          getCourseCredits(
            course
          ),
        0
      );

    /*
    |--------------------------------------------------------------------------
    | ENROLLMENT CREDIT SUMMARY
    |--------------------------------------------------------------------------
    */

    const attemptedCredits =
      allEnrollments.reduce(
        (total, enrollment) =>
          total +
          getCourseCredits(
            enrollment.course
          ),
        0
      );

    const passedCredits =
      allEnrollments.reduce(
        (total, enrollment) => {
          const grade =
            enrollment.grade;

          const gradePoints =
            Number(
              grade?.gradePoints
            );

          if (
            Number.isFinite(
              gradePoints
            ) &&
            gradePoints >= 2.0
          ) {
            return (
              total +
              getCourseCredits(
                enrollment.course
              )
            );
          }

          return total;
        },
        0
      );

    /*
    |--------------------------------------------------------------------------
    | GENERATION TIME
    |--------------------------------------------------------------------------
    */

    const generatedAt =
      new Date().toISOString();

    /*
    |--------------------------------------------------------------------------
    | RESPONSE
    |--------------------------------------------------------------------------
    */

    return res.status(200).json({
      success: true,

      generatedAt,

      summary: {
        totalStudents,

        activeStudents,

        graduatedStudents,

        inactiveStudents,

        totalCourses,

        activeCourses,

        totalEnrollments,

        currentEnrollments,

        totalGrades,

        activeUsers,

        averageGradePoints:
          Number(
            averageGradePoints.toFixed(
              2
            )
          ),

        cumulativeGPA:
          Number(
            cumulativeGPA.toFixed(
              2
            )
          ),

        totalGradedCredits:
          Number(
            totalGradedCredits.toFixed(
              2
            )
          ),

        totalCourseCredits:
          Number(
            totalCourseCredits.toFixed(
              2
            )
          ),

        attemptedCredits:
          Number(
            attemptedCredits.toFixed(
              2
            )
          ),

        passedCredits:
          Number(
            passedCredits.toFixed(
              2
            )
          ),

        graduationApplications,

        graduationApproved,

        graduationCompleted,
      },

      /*
      |--------------------------------------------------------------------------
      | CHART DATA
      |--------------------------------------------------------------------------
      */

      gradeDistribution,

      enrollmentBySemester,

      studentStatus,

      coursesByDepartment,

      mostEnrolledCourses,

      enrollmentStatus,
    });
  } catch (error) {
    console.error(
      "getReports error:",
      error
    );

    return res.status(500).json({
      success: false,

      message:
        "Failed to generate reports.",

      error:
        process.env.NODE_ENV ===
        "development"
          ? error.message
          : undefined,
    });
  }
}

/*
|--------------------------------------------------------------------------
| EXPORT
|--------------------------------------------------------------------------
*/

module.exports = {
  getReports,
};
