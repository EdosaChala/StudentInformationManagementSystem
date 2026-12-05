import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getReports,
} from "../services/api";
import "./Reports.css";

/*
|--------------------------------------------------------------------------
| SAFE CURRENT USER
|--------------------------------------------------------------------------
*/

function getCurrentUser() {
  try {
    return JSON.parse(
      localStorage.getItem(
        "sims_user"
      ) || "null"
    );
  } catch {
    return null;
  }
}

/*
|--------------------------------------------------------------------------
| NUMBER FORMATTER
|--------------------------------------------------------------------------
*/

function formatNumber(
  value,
  decimals = 0
) {
  const number =
    Number(value);

  if (!Number.isFinite(number)) {
    return decimals > 0
      ? Number(0).toFixed(decimals)
      : "0";
  }

  return number.toFixed(
    decimals
  );
}

/*
|--------------------------------------------------------------------------
| REPORTS PAGE
|--------------------------------------------------------------------------
*/

function Reports() {
  const currentUser =
    getCurrentUser();

  const [report, setReport] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");
  const [filters, setFilters] = useState({ year: "", semester: "", department: "", status: "", grade: "", course: "" });

  /*
  |--------------------------------------------------------------------------
  | LOAD REPORTS
  |--------------------------------------------------------------------------
  */

  async function loadReports() {
    try {
      setLoading(true);
      setError("");

      const data =
        await getReports();

      /*
      | Some existing API services return:
      |
      |   response.data
      |
      | while others return the
      | actual JSON directly.
      */

      const normalized =
        data?.data &&
        typeof data.data ===
          "object"
          ? data.data
          : data;

      setReport(
        normalized
      );
    } catch (err) {
      console.error(
        "Load reports error:",
        err
      );

      setError(
        err?.message ||
          "Failed to load reports."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | INITIAL LOAD
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    loadReports();
  }, []);

  /*
  |--------------------------------------------------------------------------
  | DERIVED VALUES
  |--------------------------------------------------------------------------
  */

  const reportFilters = useMemo(() => {
    const years = [...new Set((report?.enrollmentBySemester || []).map((item) => String(item.year)).filter(Boolean))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    const semesters = [...new Set((report?.enrollmentBySemester || []).map((item) => item.semester).filter(Boolean))].sort();
    const departments = [...new Set([...(report?.coursesByDepartment || []).map((item) => item.department), ...(report?.mostEnrolledCourses || []).map((item) => item.department)].filter(Boolean))].sort();
    const grades = [...new Set((report?.gradeDistribution || []).map((item) => item.letterGrade).filter(Boolean))].sort();
    return {
      years,
      semesters,
      departments,
      grades,
      enrollment: (report?.enrollmentBySemester || []).filter((item) => (!filters.year || String(item.year) === filters.year) && (!filters.semester || item.semester === filters.semester)),
      studentStatus: (report?.studentStatus || []).filter((item) => !filters.status || item.status === filters.status),
      gradesData: (report?.gradeDistribution || []).filter((item) => !filters.grade || item.letterGrade === filters.grade),
      departmentsData: (report?.coursesByDepartment || []).filter((item) => !filters.department || item.department === filters.department),
      courses: (report?.mostEnrolledCourses || []).filter((item) => (!filters.department || item.department === filters.department) && (!filters.course || `${item.courseCode || ""} ${item.courseName || ""}`.toLowerCase().includes(filters.course.toLowerCase()))),
    };
  }, [report, filters]);
  const gradeTotal = reportFilters.gradesData.reduce((sum, item) => sum + Number(item?.count || 0), 0);
  const maximumGradeCount = Math.max(1, ...reportFilters.gradesData.map((item) => Number(item?.count || 0)));
  const maximumDepartmentCount = Math.max(1, ...reportFilters.departmentsData.map((item) => Number(item?.count || 0)));
  const maximumSemesterCount = Math.max(1, ...reportFilters.enrollment.map((item) => Number(item?.count || 0)));
  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  function updateFilter(name, value) { setFilters((current) => ({ ...current, [name]: value })); }
  function renderFilterSelect(label, value, options, onChange) {
    return <label style={styles.filterLabel}>{label}<select style={styles.filterInput} value={value} onChange={(event) => onChange(event.target.value)}><option value="">All {label.toLowerCase()}</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
  }
  /*
  |--------------------------------------------------------------------------
  | EXPORT JSON REPORT
  |--------------------------------------------------------------------------
  */

  function downloadReport() {
    if (!report) {
      return;
    }

    const exportData = {
      generatedAt:
        report.generatedAt,

      summary:
        report.summary,

      gradeDistribution:
        report.gradeDistribution,

      enrollmentBySemester:
        report.enrollmentBySemester,

      studentStatus:
        report.studentStatus,

      coursesByDepartment:
        report.coursesByDepartment,

      mostEnrolledCourses:
        report.mostEnrolledCourses,

      enrollmentStatus:
        report.enrollmentStatus,
    };

    const blob =
      new Blob(
        [
          JSON.stringify(
            exportData,
            null,
            2
          ),
        ],
        {
          type:
            "application/json",
        }
      );

    const url =
      window.URL.createObjectURL(
        blob
      );

    const link =
      document.createElement(
        "a"
      );

    link.href = url;

    link.download =
      `SIMS-Report-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;

    document.body.appendChild(
      link
    );

    link.click();

    document.body.removeChild(
      link
    );

    window.URL.revokeObjectURL(
      url
    );
  }

  /*
  |--------------------------------------------------------------------------
  | PRINT REPORT
  |--------------------------------------------------------------------------
  */

  function printReport() {
    window.print();
  }

  /*
  |--------------------------------------------------------------------------
  | LOADING
  |--------------------------------------------------------------------------
  */

  if (loading) {
    return (
      <div className="reports-page" style={styles.page}>
        <div
          style={
            styles.loadingCard
          }
        >
          <div
            style={
              styles.loadingIcon
            }
          >
            📊
          </div>

          <h2
            style={
              styles.loadingTitle
            }
          >
            Generating Reports
          </h2>

          <p
            style={
              styles.loadingText
            }
          >
            Loading current SIMS
            academic and system
            statistics...
          </p>
        </div>
      </div>
    );
  }

  /*
  |--------------------------------------------------------------------------
  | ERROR
  |--------------------------------------------------------------------------
  */

  if (error) {
    return (
      <div className="reports-page" style={styles.page}>
        <div
          style={
            styles.errorBox
          }
        >
          <strong>
            Failed to load reports
          </strong>

          <div
            style={
              styles.errorMessage
            }
          >
            {error}
          </div>
        </div>

        <button
          type="button"
          style={
            styles.primaryButton
          }
          onClick={
            loadReports
          }
        >
          Try Again
        </button>
      </div>
    );
  }

  /*
  |--------------------------------------------------------------------------
  | EMPTY
  |--------------------------------------------------------------------------
  */

  if (!report) {
    return (
      <div className="reports-page" style={styles.page}>
        <div
          style={
            styles.emptyState
          }
        >
          No report data is
          available.
        </div>
      </div>
    );
  }

  const summary =
    report.summary || {};

  /*
  |--------------------------------------------------------------------------
  | RENDER
  |--------------------------------------------------------------------------
  */

  return (
    <div className="reports-page" style={styles.page}>

      {/* ==============================================================
          HEADER
      ============================================================== */}

      <div
        style={
          styles.headerRow
        }
      >
        <div>
          <div
            style={
              styles.eyebrow
            }
          >
            SIMS • REPORTING
          </div>

          <h1
            style={
              styles.title
            }
          >
            Reports & Analytics
          </h1>

          <p
            style={
              styles.subtitle
            }
          >
            Academic, enrollment,
            grading, course,
            graduation, and system
            statistics.
          </p>
        </div>

        <div
          style={
            styles.headerActions
          }
        >
          <button
            type="button"
            style={
              styles.secondaryButton
            }
            onClick={
              printReport
            }
          >
            🖨 Print
          </button>

          <button
            type="button"
            style={
              styles.primaryButton
            }
            onClick={
              downloadReport
            }
          >
            ⬇ Export JSON
          </button>

          <button
            type="button"
            style={
              styles.secondaryButton
            }
            onClick={
              loadReports
            }
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* ==============================================================
          GENERATED INFORMATION
      ============================================================== */}

      <div
        style={
          styles.generatedInfo
        }
      >
        <span>
          Report generated:{" "}
          <strong>
            {report.generatedAt
              ? new Date(
                  report.generatedAt
                ).toLocaleString()
              : "—"}
          </strong>
        </span>

        <span>
          Generated for:{" "}
          <strong>
            {currentUser?.firstName ||
              ""}{" "}
            {currentUser?.lastName ||
              ""}
          </strong>
        </span>

        {currentUser?.role && (
          <span
            style={
              styles.roleBadge
            }
          >
            {currentUser.role}
          </span>
        )}
      </div>

      <div style={styles.reportLayout}>
        <aside style={styles.filterSidebar} aria-label="Report filters">
          <div style={styles.filterHeader}><div><strong style={styles.filterTitle}>Report filters</strong><div style={styles.filterHint}>Narrow report detail</div></div><span style={styles.filterCount}>{activeFilterCount}</span></div>
          {renderFilterSelect("Academic year", filters.year, reportFilters.years, (value) => updateFilter("year", value))}
          {renderFilterSelect("Semester", filters.semester, reportFilters.semesters, (value) => updateFilter("semester", value))}
          {renderFilterSelect("Department", filters.department, reportFilters.departments, (value) => updateFilter("department", value))}
          {renderFilterSelect("Student status", filters.status, (report.studentStatus || []).map((item) => item.status).filter(Boolean), (value) => updateFilter("status", value))}
          {renderFilterSelect("Letter grade", filters.grade, reportFilters.grades, (value) => updateFilter("grade", value))}
          <label style={styles.filterLabel}>Course search<input style={styles.filterInput} type="search" placeholder="Code or course name" value={filters.course} onChange={(event) => updateFilter("course", event.target.value)} /></label>
          {activeFilterCount > 0 && <button type="button" style={styles.clearFilters} onClick={() => setFilters({ year: "", semester: "", department: "", status: "", grade: "", course: "" })}>Clear all filters</button>}
          <div style={styles.filterNote}>Filters apply to the matching charts and course list. Summary cards remain system-wide.</div>
        </aside>
        <div style={styles.reportContent}>
      {/* ==============================================================
          SUMMARY CARDS
      ============================================================== */}

      <div
        style={
          styles.statsGrid
        }
      >
        <StatCard
          icon="👨‍🎓"
          label="Total Students"
          value={
            summary.totalStudents ||
            0
          }
        />

        <StatCard
          icon="✅"
          label="Active Students"
          value={
            summary.activeStudents ||
            0
          }
        />

        <StatCard
          icon="🎓"
          label="Graduated Students"
          value={
            summary.graduatedStudents ||
            0
          }
        />

        <StatCard
          icon="📚"
          label="Active Courses"
          value={
            summary.activeCourses ||
            0
          }
        />

        <StatCard
          icon="📝"
          label="Current Enrollments"
          value={
            summary.currentEnrollments ||
            0
          }
        />

        <StatCard
          icon="⭐"
          label="Grades Entered"
          value={
            summary.totalGrades ||
            0
          }
        />

        <StatCard
          icon="📈"
          label="Cumulative GPA"
          value={formatNumber(
            summary.cumulativeGPA,
            2
          )}
          highlight
        />

        <StatCard
          icon="👥"
          label="Active Users"
          value={
            summary.activeUsers ||
            0
          }
        />
      </div>

      {/* ==============================================================
          ACADEMIC CREDIT SUMMARY
      ============================================================== */}

      <div
        style={
          styles.statsGrid
        }
      >
        <StatCard
          icon="💳"
          label="Course Credits"
          value={formatNumber(
            summary.totalCourseCredits,
            2
          )}
        />

        <StatCard
          icon="📘"
          label="Attempted Credits"
          value={formatNumber(
            summary.attemptedCredits,
            2
          )}
        />

        <StatCard
          icon="🏆"
          label="Passed Credits"
          value={formatNumber(
            summary.passedCredits,
            2
          )}
        />

        <StatCard
          icon="📖"
          label="Graded Credits"
          value={formatNumber(
            summary.totalGradedCredits,
            2
          )}
        />

        <StatCard
          icon="🔢"
          label="Average Grade Points"
          value={formatNumber(
            summary.averageGradePoints,
            2
          )}
          highlight
        />
      </div>

      {/* ==============================================================
          GRADE DISTRIBUTION
      ============================================================== */}

      <section
        style={
          styles.card
        }
      >
        <div
          style={
            styles.cardHeader
          }
        >
          <div>
            <h2
              style={
                styles.sectionTitle
              }
            >
              Grade Distribution
            </h2>

            <p
              style={
                styles.sectionSubtitle
              }
            >
              Distribution of
              recorded letter grades
              in the system.
            </p>
          </div>

          <div
            style={
              styles.headerMetric
            }
          >
            {gradeTotal} total
            grades
          </div>
        </div>

        {(
          report.gradeDistribution ||
          []
        ).length === 0 ? (
          <div
            style={
              styles.emptyMini
            }
          >
            No grade data
            available.
          </div>
        ) : (
          <div
            style={
              styles.gradeChart
            }
          >
            {reportFilters.gradesData.map(
              (item) => {
                const count =
                  Number(
                    item?.count ||
                      0
                  );

                const width =
                  Math.min(
                    100,
                    (count /
                      maximumGradeCount) *
                      100
                  );

                return (
                  <div
                    key={
                      item.letterGrade
                    }
                    style={
                      styles.gradeRow
                    }
                  >
                    <div
                      style={
                        styles.gradeLabel
                      }
                    >
                      {
                        item.letterGrade
                      }
                    </div>

                    <div
                      style={
                        styles.barContainer
                      }
                    >
                      <div
                        style={{
                          ...styles.bar,
                          width: `${width}%`,
                        }}
                      />
                    </div>

                    <div
                      style={
                        styles.gradeCount
                      }
                    >
                      {count}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </section>

      {/* ==============================================================
          ENROLLMENT + STUDENT STATUS
      ============================================================== */}

      <div
        style={
          styles.twoColumn
        }
      >

        {/* ENROLLMENT BY SEMESTER */}

        <section
          style={
            styles.card
          }
        >
          <h2
            style={
              styles.sectionTitle
            }
          >
            Enrollment by Semester
          </h2>

          <p
            style={
              styles.sectionSubtitle
            }
          >
            Course registrations
            grouped by academic year
            and semester.
          </p>

          {(
            reportFilters.enrollment ||
            []
          ).length === 0 ? (
            <div
              style={
                styles.emptyMini
              }
            >
              No enrollment data
              available.
            </div>
          ) : (
            <div
              style={
                styles.chartList
              }
            >
              {reportFilters.enrollment.map(
                (item) => {
                  const count =
                    Number(
                      item?.count ||
                        0
                    );

                  const width =
                    Math.min(
                      100,
                      (count /
                        maximumSemesterCount) *
                        100
                    );

                  return (
                    <div
                      key={`${item.year}-${item.semester}`}
                      style={
                        styles.chartListRow
                      }
                    >
                      <div
                        style={
                          styles.chartLabel
                        }
                      >
                        {item.year} •{" "}
                        {
                          item.semester
                        }
                      </div>

                      <div
                        style={
                          styles.barContainer
                        }
                      >
                        <div
                          style={{
                            ...styles.bar,
                            width: `${width}%`,
                          }}
                        />
                      </div>

                      <strong
                        style={
                          styles.countValue
                        }
                      >
                        {count}
                      </strong>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </section>

        {/* STUDENT STATUS */}

        <section
          style={
            styles.card
          }
        >
          <h2
            style={
              styles.sectionTitle
            }
          >
            Student Status
          </h2>

          <p
            style={
              styles.sectionSubtitle
            }
          >
            Current academic status
            of students.
          </p>

          {(
            reportFilters.studentStatus ||
            []
          ).length === 0 ? (
            <div
              style={
                styles.emptyMini
              }
            >
              No student status
              data.
            </div>
          ) : (
            <div
              style={
                styles.statusGrid
              }
            >
              {reportFilters.studentStatus.map(
                (item) => (
                  <div
                    key={
                      item.status
                    }
                    style={
                      styles.statusCard
                    }
                  >
                    <span
                      style={
                        styles.statusLabel
                      }
                    >
                      {
                        item.status
                      }
                    </span>

                    <strong
                      style={
                        styles.statusValue
                      }
                    >
                      {
                        item.count
                      }
                    </strong>
                  </div>
                )
              )}
            </div>
          )}
        </section>
      </div>

      {/* ==============================================================
          GRADUATION STATISTICS
      ============================================================== */}

      <section
        style={
          styles.card
        }
      >
        <div
          style={
            styles.cardHeader
          }
        >
          <div>
            <h2
              style={
                styles.sectionTitle
              }
            >
              Graduation Statistics
            </h2>

            <p
              style={
                styles.sectionSubtitle
              }
            >
              Current graduation
              application activity.
            </p>
          </div>
        </div>

        <div
          style={
            styles.statsGrid
          }
        >
          <StatCard
            icon="📋"
            label="Applications"
            value={
              summary.graduationApplications ||
              0
            }
          />

          <StatCard
            icon="🔍"
            label="Under Review"
            value={
              (
                report
                  .enrollmentStatus ||
                []
              ).length >= 0
                ? "—"
                : "—"
            }
            neutral
          />

          <StatCard
            icon="✅"
            label="Approved"
            value={
              summary.graduationApproved ||
              0
            }
          />

          <StatCard
            icon="🎓"
            label="Completed"
            value={
              summary.graduationCompleted ||
              0
            }
          />
        </div>
      </section>

      {/* ==============================================================
          COURSES BY DEPARTMENT
      ============================================================== */}

      <section
        style={
          styles.card
        }
      >
        <h2
          style={
            styles.sectionTitle
          }
        >
          Courses by Department
        </h2>

        <p
          style={
            styles.sectionSubtitle
          }
        >
          Number of courses offered
          by each department.
        </p>

        {(
          reportFilters.departmentsData ||
          []
        ).length === 0 ? (
          <div
            style={
              styles.emptyMini
            }
          >
            No department data
            available.
          </div>
        ) : (
          <div
            style={
              styles.departmentList
            }
          >
            {reportFilters.departmentsData.map(
              (item) => {
                const count =
                  Number(
                    item?.count ||
                      0
                  );

                const width =
                  Math.min(
                    100,
                    (count /
                      maximumDepartmentCount) *
                      100
                  );

                return (
                  <div
                    key={
                      item.department
                    }
                    style={
                      styles.departmentRow
                    }
                  >
                    <div
                      style={
                        styles.departmentName
                      }
                    >
                      {
                        item.department
                      }
                    </div>

                    <div
                      style={
                        styles.barContainer
                      }
                    >
                      <div
                        style={{
                          ...styles.bar,
                          width: `${width}%`,
                        }}
                      />
                    </div>

                    <strong
                      style={
                        styles.countValue
                      }
                    >
                      {count}
                    </strong>
                  </div>
                );
              }
            )}
          </div>
        )}
      </section>

      {/* ==============================================================
          MOST ENROLLED COURSES
      ============================================================== */}

      <section
        style={
          styles.card
        }
      >
        <div
          style={
            styles.cardHeader
          }
        >
          <div>
            <h2
              style={
                styles.sectionTitle
              }
            >
              Most Enrolled Courses
            </h2>

            <p
              style={
                styles.sectionSubtitle
              }
            >
              Courses with the highest
              number of registrations.
            </p>
          </div>
        </div>

        {(
          reportFilters.courses ||
          []
        ).length === 0 ? (
          <div
            style={
              styles.emptyState
            }
          >
            No course enrollment
            data available.
          </div>
        ) : (
          <div
            style={
              styles.tableWrapper
            }
          >
            <table
              style={
                styles.table
              }
            >
              <thead>
                <tr>
                  <th
                    style={
                      styles.th
                    }
                  >
                    Rank
                  </th>

                  <th
                    style={
                      styles.th
                    }
                  >
                    Course Code
                  </th>

                  <th
                    style={
                      styles.th
                    }
                  >
                    Course Name
                  </th>

                  <th
                    style={
                      styles.th
                    }
                  >
                    Department
                  </th>

                  <th
                    style={
                      styles.th
                    }
                  >
                    Credits
                  </th>

                  <th
                    style={
                      styles.th
                    }
                  >
                    Enrollments
                  </th>
                </tr>
              </thead>

              <tbody>
                {reportFilters.courses.map(
                  (
                    course,
                    index
                  ) => (
                    <tr
                      key={
                        course.courseId
                      }
                    >
                      <td
                        style={
                          styles.td
                        }
                      >
                        <strong>
                          #
                          {index +
                            1}
                        </strong>
                      </td>

                      <td
                        style={
                          styles.td
                        }
                      >
                        <strong>
                          {
                            course.courseCode
                          }
                        </strong>
                      </td>

                      <td
                        style={
                          styles.td
                        }
                      >
                        {
                          course.courseName
                        }
                      </td>

                      <td
                        style={
                          styles.td
                        }
                      >
                        {
                          course.department ||
                          "Unknown"
                        }
                      </td>

                      <td
                        style={
                          styles.td
                        }
                      >
                        {formatNumber(
                          course.credits ??
                            course.creditHours,
                          2
                        )}
                      </td>

                      <td
                        style={
                          styles.td
                        }
                      >
                        <span
                          style={
                            styles.enrollmentBadge
                          }
                        >
                          {
                            course.enrollmentCount
                          }
                        </span>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ==============================================================
          ENROLLMENT STATUS
      ============================================================== */}

      <section
        style={
          styles.card
        }
      >
        <h2
          style={
            styles.sectionTitle
          }
        >
          Enrollment Status
        </h2>

        <p
          style={
            styles.sectionSubtitle
          }
        >
          Current state of course
          enrollment records.
        </p>

        {(
          report.enrollmentStatus ||
          []
        ).length === 0 ? (
          <div
            style={
              styles.emptyMini
            }
          >
            No enrollment status
            data.
          </div>
        ) : (
          <div
            style={
              styles.statusGrid
            }
          >
            {report.enrollmentStatus.map(
              (item) => (
                <div
                  key={
                    item.status
                  }
                  style={
                    styles.statusCard
                  }
                >
                  <span
                    style={
                      styles.statusLabel
                    }
                  >
                    {
                      item.status
                    }
                  </span>

                  <strong
                    style={
                      styles.statusValue
                    }
                  >
                    {
                      item.count
                    }
                  </strong>
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* ==============================================================
          FOOTER
      ============================================================== */}

      <div
        style={
          styles.footerNote
        }
      >
        SIMS Reporting Module •
        Generated from the current
        PostgreSQL database.
      </div>
        </div>
      </div>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| STAT CARD
|--------------------------------------------------------------------------
*/

function StatCard({
  icon,
  label,
  value,
  highlight = false,
}) {
  return (
    <div
      style={
        styles.statCard
      }
    >
      <div
        style={
          styles.statTop
        }
      >
        <div
          style={
            styles.statIcon
          }
        >
          {icon}
        </div>

        <span
          style={
            styles.statLabel
          }
        >
          {label}
        </span>
      </div>

      <strong
        style={
          highlight
            ? styles.gpaValue
            : styles.statValue
        }
      >
        {value}
      </strong>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| STYLES
|--------------------------------------------------------------------------
*/

const styles = {
  page: {
    padding:
      "28px",
    maxWidth:
      "1500px",
    margin:
      "0 auto",
    background:
      "#f7f9fc",
    minHeight:
      "100vh",
    boxSizing:
      "border-box",
    fontFamily:
      "Inter, Arial, Helvetica, sans-serif",
  },

  reportLayout: { display: "block", minWidth: 0 },
  reportContent: { minWidth: 0 },
  filterSidebar: { display: "flex", flexWrap: "wrap", alignItems: "end", gap: "12px", background: "#ffffff", border: "1px solid #e4e7ec", borderRadius: "15px", padding: "16px", marginBottom: "20px", boxShadow: "0 3px 12px rgba(16, 24, 40, 0.04)" },
  filterHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", minWidth: "155px", marginRight: "4px", marginBottom: "13px" },
  filterTitle: { color: "#101828", fontSize: "15px" },
  filterHint: { color: "#667085", fontSize: "11px", marginTop: "3px" },
  filterCount: { display: "inline-flex", minWidth: "24px", height: "24px", borderRadius: "999px", justifyContent: "center", alignItems: "center", background: "#eef4ff", color: "#2457c5", fontSize: "12px", fontWeight: "800" },
  filterLabel: { display: "flex", flexDirection: "column", gap: "6px", flex: "1 1 145px", minWidth: "135px", marginBottom: "0", color: "#344054", fontSize: "12px", fontWeight: "700" },
  filterInput: { width: "100%", boxSizing: "border-box", minHeight: "38px", padding: "9px 10px", borderRadius: "8px", border: "1px solid #d0d5dd", background: "#ffffff", color: "#101828", fontSize: "12px", outlineColor: "#2563eb" },
  clearFilters: { flex: "0 0 auto", border: "1px solid #d0d5dd", borderRadius: "8px", background: "#ffffff", color: "#2457c5", padding: "10px 12px", fontWeight: "700", fontSize: "12px", cursor: "pointer" },
  filterNote: { flex: "1 0 100%", marginTop: "0", paddingTop: "10px", borderTop: "1px solid #eaecf0", color: "#667085", fontSize: "11px", lineHeight: "1.5" },
  eyebrow: {
    fontSize:
      "11px",
    fontWeight:
      "800",
    letterSpacing:
      "1.5px",
    color:
      "#2563eb",
    marginBottom:
      "7px",
  },

  headerRow: {
    display:
      "flex",
    justifyContent:
      "space-between",
    alignItems:
      "flex-start",
    gap:
      "20px",
    marginBottom:
      "10px",
    flexWrap:
      "wrap",
  },

  title: {
    margin:
      0,
    fontSize:
      "31px",
    fontWeight:
      "800",
    color:
      "#101828",
  },

  subtitle: {
    margin:
      "8px 0 0",
    fontSize:
      "14px",
    lineHeight:
      "1.6",
    color:
      "#667085",
  },

  headerActions: {
    display:
      "flex",
    gap:
      "8px",
    flexWrap:
      "wrap",
  },

  primaryButton: {
    border:
      "none",
    borderRadius:
      "9px",
    background:
      "#2563eb",
    color:
      "#ffffff",
    padding:
      "10px 15px",
    fontSize:
      "13px",
    fontWeight:
      "800",
    cursor:
      "pointer",
  },

  secondaryButton: {
    border:
      "1px solid #d0d5dd",
    borderRadius:
      "9px",
    background:
      "#ffffff",
    color:
      "#344054",
    padding:
      "10px 15px",
    fontSize:
      "13px",
    fontWeight:
      "800",
    cursor:
      "pointer",
  },

  generatedInfo: {
    display:
      "flex",
    gap:
      "14px",
    flexWrap:
      "wrap",
    alignItems:
      "center",
    marginBottom:
      "22px",
    color:
      "#667085",
    fontSize:
      "12px",
  },

  roleBadge: {
    background:
      "#eef4ff",
    color:
      "#2457c5",
    borderRadius:
      "999px",
    padding:
      "4px 9px",
    fontWeight:
      "800",
    fontSize:
      "10px",
  },

  statsGrid: {
    display:
      "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap:
      "14px",
    marginBottom:
      "18px",
  },

  statCard: {
    background:
      "#ffffff",
    border:
      "1px solid #e4e7ec",
    borderRadius:
      "14px",
    padding:
      "17px",
    minHeight:
      "105px",
    display:
      "flex",
    flexDirection:
      "column",
    justifyContent:
      "space-between",
    boxShadow:
      "0 3px 12px rgba(16, 24, 40, 0.04)",
  },

  statTop: {
    display:
      "flex",
    alignItems:
      "center",
    gap:
      "9px",
  },

  statIcon: {
    width:
      "34px",
    height:
      "34px",
    display:
      "flex",
    alignItems:
      "center",
    justifyContent:
      "center",
    borderRadius:
      "10px",
    background:
      "#edf4ff",
    fontSize:
      "17px",
  },

  statLabel: {
    color:
      "#667085",
    fontSize:
      "12px",
    fontWeight:
      "700",
  },

  statValue: {
    color:
      "#101828",
    fontSize:
      "25px",
    fontWeight:
      "800",
  },

  gpaValue: {
    color:
      "#15803d",
    fontSize:
      "25px",
    fontWeight:
      "800",
  },

  card: {
    background:
      "#ffffff",
    border:
      "1px solid #e4e7ec",
    borderRadius:
      "15px",
    padding:
      "21px",
    marginBottom:
      "18px",
    boxShadow:
      "0 3px 12px rgba(16, 24, 40, 0.04)",
  },

  cardHeader: {
    display:
      "flex",
    justifyContent:
      "space-between",
    alignItems:
      "flex-start",
    gap:
      "15px",
    marginBottom:
      "18px",
    flexWrap:
      "wrap",
  },

  sectionTitle: {
    margin:
      0,
    fontSize:
      "18px",
    fontWeight:
      "800",
    color:
      "#101828",
  },

  sectionSubtitle: {
    margin:
      "5px 0 0",
    color:
      "#667085",
    fontSize:
      "12px",
  },

  headerMetric: {
    fontSize:
      "12px",
    fontWeight:
      "800",
    color:
      "#344054",
    background:
      "#f2f4f7",
    padding:
      "7px 10px",
    borderRadius:
      "999px",
  },

  gradeChart: {
    display:
      "flex",
    flexDirection:
      "column",
    gap:
      "11px",
  },

  gradeRow: {
    display:
      "grid",
    gridTemplateColumns:
      "48px 1fr 42px",
    alignItems:
      "center",
    gap:
      "10px",
  },

  gradeLabel: {
    fontSize:
      "13px",
    fontWeight:
      "800",
    color:
      "#344054",
  },

  barContainer: {
    height:
      "11px",
    background:
      "#eef2f6",
    borderRadius:
      "999px",
    overflow:
      "hidden",
  },

  bar: {
    height:
      "100%",
    background:
      "#2563eb",
    borderRadius:
      "999px",
    minWidth:
      "2px",
    transition:
      "width 0.3s ease",
  },

  gradeCount: {
    textAlign:
      "right",
    fontSize:
      "12px",
    fontWeight:
      "800",
    color:
      "#344054",
  },

  twoColumn: {
    display:
      "grid",
    gridTemplateColumns:
      "repeat(2, minmax(0, 1fr))",
    gap:
      "18px",
  },

  chartList: {
    display:
      "flex",
    flexDirection:
      "column",
    gap:
      "13px",
    marginTop:
      "18px",
  },

  chartListRow: {
    display:
      "grid",
    gridTemplateColumns:
      "115px 1fr 45px",
    gap:
      "10px",
    alignItems:
      "center",
  },

  chartLabel: {
    fontSize:
      "12px",
    fontWeight:
      "700",
    color:
      "#475467",
  },

  countValue: {
    fontSize:
      "12px",
    color:
      "#344054",
    textAlign:
      "right",
  },

  statusGrid: {
    display:
      "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(145px, 1fr))",
    gap:
      "12px",
    marginTop:
      "18px",
  },

  statusCard: {
    background:
      "#f8fafc",
    border:
      "1px solid #e4e7ec",
    borderRadius:
      "10px",
    padding:
      "15px",
  },

  statusLabel: {
    display:
      "block",
    color:
      "#667085",
    fontSize:
      "11px",
    fontWeight:
      "800",
    marginBottom:
      "6px",
  },

  statusValue: {
    color:
      "#101828",
    fontSize:
      "24px",
    fontWeight:
      "800",
  },

  departmentList: {
    display:
      "flex",
    flexDirection:
      "column",
    gap:
      "13px",
    marginTop:
      "18px",
  },

  departmentRow: {
    display:
      "grid",
    gridTemplateColumns:
      "190px 1fr 45px",
    gap:
      "10px",
    alignItems:
      "center",
  },

  departmentName: {
    fontSize:
      "12px",
    fontWeight:
      "700",
    color:
      "#475467",
  },

  tableWrapper: {
    overflowX:
      "auto",
    marginTop:
      "4px",
  },

  table: {
    width:
      "100%",
    minWidth:
      "850px",
    borderCollapse:
      "collapse",
  },

  th: {
    textAlign:
      "left",
    padding:
      "12px",
    fontSize:
      "11px",
    textTransform:
      "uppercase",
    letterSpacing:
      "0.4px",
    color:
      "#475467",
    background:
      "#f8fafc",
    borderBottom:
      "1px solid #e4e7ec",
  },

  td: {
    padding:
      "12px",
    fontSize:
      "13px",
    color:
      "#344054",
    borderBottom:
      "1px solid #f2f4f7",
  },

  enrollmentBadge: {
    display:
      "inline-flex",
    alignItems:
      "center",
    justifyContent:
      "center",
    minWidth:
      "28px",
    padding:
      "4px 8px",
    borderRadius:
      "999px",
    background:
      "#eef4ff",
    color:
      "#2457c5",
    fontSize:
      "11px",
    fontWeight:
      "800",
  },

  emptyMini: {
    padding:
      "28px",
    textAlign:
      "center",
    color:
      "#667085",
    background:
      "#f8fafc",
    borderRadius:
      "9px",
    marginTop:
      "15px",
  },

  emptyState: {
    padding:
      "30px",
    textAlign:
      "center",
    color:
      "#667085",
    background:
      "#f8fafc",
    borderRadius:
      "9px",
  },

  loadingCard: {
    maxWidth:
      "460px",
    margin:
      "100px auto",
    padding:
      "38px",
    background:
      "#ffffff",
    border:
      "1px solid #e4e7ec",
    borderRadius:
      "15px",
    textAlign:
      "center",
    boxShadow:
      "0 8px 25px rgba(16, 24, 40, 0.06)",
  },

  loadingIcon: {
    fontSize:
      "40px",
    marginBottom:
      "8px",
  },

  loadingTitle: {
    margin:
      0,
    fontSize:
      "20px",
    color:
      "#101828",
  },

  loadingText: {
    margin:
      "8px 0 0",
    color:
      "#667085",
    fontSize:
      "13px",
  },

  errorBox: {
    padding:
      "16px",
    background:
      "#fff1f2",
    border:
      "1px solid #fecdd3",
    borderRadius:
      "10px",
    color:
      "#b42318",
    marginBottom:
      "15px",
  },

  errorMessage: {
    marginTop:
      "5px",
    fontSize:
      "13px",
  },

  footerNote: {
    padding:
      "10px",
    textAlign:
      "center",
    fontSize:
      "11px",
    color:
      "#98a2b3",
  },
};

export default Reports;
