import "./DashboardWorkPanel.css";

function displayRole(role) {
  return String(role || "SIMS USER").replaceAll("_", " ");
}

function formatTerm(term) {
  if (!term) return "No current academic term configured";
  return `Academic Year ${term.academicYear} · Semester ${term.semester}`;
}

function getRoleGuide(role) {
  const guides = {
    ADMIN: ["University-wide monitoring", "Grade approval workload", "Student, course, and user access"],
    REGISTRAR: ["Registration activity", "Academic records and grades", "Current-term administration"],
    DEPARTMENT_HEAD: ["Department workload", "Lecturer and student counts", "Course-slip preparation"],
    LECTURE: ["Assigned teaching workload", "Grade entry and returned grades", "Course and section status"],
    STUDENT: ["Semester registration status", "Current course-slip load", "Academic placement and grades"],
    COLLEAGUE_DEAN: ["College departments", "Department Head assignments", "College student activity"],
  };
  return guides[role] || ["Account overview", "Available academic information", "SIMS actions for your role"];
}

function WorkMetric({ label, value, detail }) {
  return (
    <div className="role-work-metric">
      <span>{label}</span>
      <strong>{value ?? 0}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}

function WorkAction({ label, onClick, secondary = false }) {
  return (
    <button type="button" className={`role-work-action${secondary ? " is-secondary" : ""}`} onClick={onClick}>
      {label}<span aria-hidden="true">→</span>
    </button>
  );
}

function UniversityWork({ work, role, navigate }) {
  const university = work.university || {};
  const metrics = [
    { label: "Freshman applications", value: university.pendingFreshmanApplications, detail: "Pending review", path: "/freshman-applications" },
    { label: "Grade batches", value: university.gradesAwaitingDepartments, detail: "Awaiting Department Heads", path: "/department/grade-review" },
    { label: "Semester registrations", value: university.termRegistrations, detail: "For the current term", path: "/registration" },
  ];
  return (
    <>
      <div className="role-work-metrics">
        {metrics.map((item) => (
          <button type="button" className="role-work-metric role-work-metric-button" key={item.label} onClick={() => navigate(item.path)}>
            <span>{item.label}</span><strong>{item.value ?? 0}</strong><small>{item.detail}</small><i aria-hidden="true">→</i>
          </button>
        ))}
      </div>
      <div className="role-work-footer">
        <span>{formatTerm(university.currentTerm)}</span>
        <div className="role-work-actions">
          <WorkAction label="Open students" onClick={() => navigate("/students")} secondary />
          <WorkAction label="Academic structure" onClick={() => navigate("/academic-structure")} />
          {role === "REGISTRAR" && <WorkAction label="GPA records" onClick={() => navigate("/gpa-records")} secondary />}
        </div>
      </div>
    </>
  );
}

function DepartmentHeadWork({ work, navigate }) {
  const details = work.departmentHead || {};
  const summary = details.summary || {};
  const submissions = details.pendingCourseSubmissions || [];
  return (
    <>
      <div className="role-work-metrics">
        <WorkMetric label="Active courses" value={summary.activeCourses} />
        <WorkMetric label="Department students" value={summary.activeStudents} />
        <WorkMetric label="Lecturers" value={summary.activeFaculty} />
        <WorkMetric label="Grades waiting" value={submissions.reduce((sum, row) => sum + Number(row.studentCount || 0), 0)} detail="Submitted by lecturers" />
      </div>
      <div className="role-work-section">
        <div className="role-work-empty">
          <strong>Grade records are read-only for Department Heads.</strong>
          <span>Lecturers enter grades, while authorized administrators and registrars manage approvals and changes.</span>
        </div>
      </div>
      <div className="role-work-footer"><span>{formatTerm(details.currentTerm)}</span><WorkAction label="Generate course slips" onClick={() => navigate("/department-course-slip")} secondary /></div>
    </>
  );
}

function FacultyWork({ work, navigate }) {
  const details = work.faculty || {};
  const summary = details.summary || {};
  const courses = details.assignedCourses || [];
  return (
    <>
      <div className="role-work-metrics">
        <WorkMetric label="Assigned courses" value={summary.assignedCourseCount} />
        <WorkMetric label="Enrolled students" value={summary.enrolledStudentCount} />
        <WorkMetric label="Ungraded records" value={summary.ungradedCount} detail="On your assigned courses" />
        <WorkMetric label="Returned grades" value={summary.returnedCount} detail="Needs your attention" />
      </div>
      <div className="role-work-section">
        <div className="role-work-section-heading"><div><h4>My teaching assignments</h4><p>Courses and sections assigned to your lecturer account.</p></div><WorkAction label="Open grade entry" onClick={() => navigate("/faculty/grades")} /></div>
        {courses.length ? (
          <div className="role-work-course-grid">
            {courses.map((course) => (
              <article className="role-work-course-card" key={course.id}>
                <div className="role-work-course-card-top"><span className="role-work-course-code">{course.courseCode}</span><span className="role-work-credit">{course.creditHours ?? 0} credits</span></div>
                <h5>{course.courseName}</h5>
                <p>{course.sections?.length ? course.sections.map((section) => `Section ${section.sectionCode}${section.academicYear ? ` · ${section.academicYear}/${section.semester}` : ""}`).join("  |  ") : "Course-wide assignment"}</p>
                <div className="role-work-course-statuses">
                  <span><b>{course.enrolledStudentCount}</b> students</span>
                  <span className={course.ungradedCount ? "is-attention" : ""}><b>{course.ungradedCount}</b> ungraded</span>
                  {course.returnedCount > 0 && <span className="is-returned"><b>{course.returnedCount}</b> returned</span>}
                  {course.awaitingDepartmentHeadCount > 0 && <span><b>{course.awaitingDepartmentHeadCount}</b> at Department Head</span>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="role-work-empty"><strong>No active course assignment was found.</strong><span>Ask your Department Head to assign a course to your lecturer account.</span></div>
        )}
      </div>
      <div className="role-work-footer"><span>{formatTerm(details.currentTerm)}</span><div className="role-work-actions"><WorkAction label="Grade students" onClick={() => navigate("/faculty/grades")} /><WorkAction label="Grade governance" onClick={() => navigate("/grade-governance")} secondary /></div></div>
    </>
  );
}

function StudentWork({ work, navigate }) {
  const details = work.student || {};
  const status = details.registrationStatus;
  const registered = status === "REGISTERED";
  const statusLabel = status === "NO_CURRENT_TERM" ? "No current term" : status === "PROFILE_NOT_LINKED" ? "Profile not linked" : registered ? "Registered" : "Registration needed";
  const courses = details.currentCourses || [];
  return (
    <>
      <div className="role-work-metrics">
        <WorkMetric label="Student ID" value={details.studentId || "—"} detail={details.yearLevel ? `Year ${details.yearLevel}` : "Year level not assigned"} />
        <WorkMetric label="My department" value={details.department?.name || "—"} detail={details.program?.name || "Program not assigned"} />
        <WorkMetric label="Current-term courses" value={details.currentCourseCount ?? 0} detail="From your latest course slip" />
        <div className={`role-work-metric role-work-status-metric${registered ? " is-success" : " is-attention"}`}><span>Semester registration</span><strong>{statusLabel}</strong><small>{formatTerm(details.currentTerm)}</small></div>
      </div>
      <div className="role-work-section">
        <div className="role-work-section-heading">
          <div><h4>Courses for {formatTerm(details.currentTerm)}</h4><p>Current-term load from your issued course slip and term-linked sections.</p></div>
        </div>
        {courses.length ? (
          <div className="role-work-course-list">
            {courses.map((course) => {
              const gradeLabel = course.gradeStatus === "APPROVED"
                ? `Approved${course.letterGrade ? ` · ${course.letterGrade}` : ""}`
                : course.gradeStatus === "SENT_TO_DEPARTMENT_HEAD"
                  ? "Awaiting Department Head"
                  : course.gradeStatus === "RETURNED"
                    ? "Returned to Faculty"
                  : course.gradeStatus === "DRAFT" || course.gradeStatus === "PUBLISHED"
                      ? "Grade in progress"
                      : course.gradeStatus === "TERM_UNRESOLVED"
                        ? "Grade term not linked"
                        : "Not graded";
              return (
                <article className="role-work-student-course-row" key={course.id}>
                  <span className="role-work-course-code">{course.courseCode}</span>
                  <div className="role-work-course-name"><strong>{course.courseName}</strong><small>{course.sectionCode ? `Section ${course.sectionCode}` : "Course-slip assignment"}</small></div>
                  <span className="role-work-credit">{course.creditHours} credits</span>
                  <span className={`role-work-student-grade${course.gradeStatus === "APPROVED" ? " is-approved" : ""}`}>{gradeLabel}</span>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="role-work-empty">
            <strong>{status === "NO_CURRENT_TERM" ? "No active academic term is configured." : "No course slip is available for the current term yet."}</strong>
            <span>{status === "NO_CURRENT_TERM" ? "Contact the Registrar for the academic calendar." : "Your Department Head can generate the term course slip after semester registration is complete."}</span>
          </div>
        )}
      </div>
      <div className="role-work-footer"><span>{status === "NO_CURRENT_TERM" ? "Current-term course information is unavailable." : registered ? "Your current term registration is recorded." : "Review your academic situation before registering for the next term."}</span><div className="role-work-actions"><WorkAction label="Semester registration" onClick={() => navigate("/registration")} /><WorkAction label="My academic record" onClick={() => navigate("/student-academic")} secondary /></div></div>
    </>
  );
}

function ColleagueWork({ work, navigate }) {
  const details = work.colleague || {};
  const summary = details.summary || {};
  const departments = details.departments || [];
  return (
    <>
      <div className="role-work-metrics">
        <WorkMetric label="Departments" value={summary.departmentCount} detail="In your college" />
        <WorkMetric label="Department Heads" value={summary.departmentHeadCount} detail="Active assignments" />
        <WorkMetric label="Active students" value={summary.activeStudents} detail="College-scoped" />
      </div>
      <div className="role-work-section">
        <div className="role-work-section-heading"><div><h4>Departments in my college</h4><p>Leadership and student counts stay within your college.</p></div><WorkAction label="Manage Department Heads" onClick={() => navigate("/college/department-head-management")} /></div>
        {departments.length ? (
          <div className="role-work-department-list">
            {departments.map((department) => (
              <article className="role-work-department-row" key={department.id}>
                <span className="role-work-course-code">{department.code}</span>
                <div><strong>{department.name}</strong><small>{department.departmentHead || "Department Head not assigned"}</small></div>
                <span>{department.activeStudents} students</span>
                <span>{department.activeCourses} courses</span>
              </article>
            ))}
          </div>
        ) : (
          <div className="role-work-empty"><strong>No departments are linked to this college account.</strong><span>Check that your COLLEAGUE DEAN account has the correct college assignment.</span></div>
        )}
      </div>
      <div className="role-work-footer"><span>{details.college?.name || "College not assigned"}</span><WorkAction label="Open college students" onClick={() => navigate("/students")} secondary /></div>
    </>
  );
}

export default function DashboardWorkPanel({ role, work, navigate }) {
  const normalizedRole = String(role || work?.role || "USER").toUpperCase();
  const identity = work?.identity || {};
  const title = identity.scope || identity.title || "Assignment information unavailable";
  const description = identity.description || "Your dashboard reflects the permissions and assignments linked to your SIMS account.";

  return (
    <section className={`dashboard-role-work dashboard-role-work--${normalizedRole.toLowerCase()}`} aria-label="Role assignment and current workload">
      <header className="role-work-identity">
        <div className="role-work-identity-copy">
          <span className="role-work-eyebrow">YOUR ROLE · {displayRole(normalizedRole)}</span>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <span className="role-work-scope-badge">{identity.title || displayRole(normalizedRole)}</span>
      </header>
      <div className="role-work-content">
        <div className="role-work-guide" aria-label="What this dashboard includes">
          <div className="role-work-guide-title"><span aria-hidden="true">i</span><strong>What is implemented here</strong><small>These sections reflect the permissions of your role.</small></div>
          <div className="role-work-guide-items">{getRoleGuide(normalizedRole).map((item) => <span key={item}><b aria-hidden="true">✓</b>{item}</span>)}</div>
        </div>
        {normalizedRole === "ADMIN" || normalizedRole === "REGISTRAR" ? <UniversityWork work={work} role={normalizedRole} navigate={navigate} /> : null}
        {normalizedRole === "DEPARTMENT_HEAD" ? <DepartmentHeadWork work={work} navigate={navigate} /> : null}
        {normalizedRole === "LECTURE" ? <FacultyWork work={work} navigate={navigate} /> : null}
        {normalizedRole === "STUDENT" ? <StudentWork work={work} navigate={navigate} /> : null}
        {normalizedRole === "COLLEAGUE_DEAN" ? <ColleagueWork work={work} navigate={navigate} /> : null}
      </div>
    </section>
  );
}
