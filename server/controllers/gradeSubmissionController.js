const { Op } = require("sequelize");
const { sequelize, Course, CourseSection, Department, Enrollment, Grade, Message, Student, User } = require("../models");

const ASSESSMENTS = [
  ["midExam", "midExamWeight"],
  ["quiz", "quizWeight"],
  ["finalExam", "finalExamWeight"],
  ["labExam", "labExamWeight"],
  ["assignment", "assignmentWeight"],
];
const COURSE_ATTRIBUTES = [
  "id", "courseCode", "courseName", "departmentId", "creditHours",
  "midExamWeight", "quizWeight", "finalExamWeight", "labExamWeight", "assignmentWeight",
];

function actorId(req) {
  const id = Number(req.user?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function actorName(user) {
  return `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || user?.email || "SIMS user";
}

function isCompleteGrade(grade) {
  if (grade.totalScore === null || grade.totalScore === undefined || !grade.letterGrade || grade.gradePoints === null || grade.gradePoints === undefined) {
    return false;
  }
  const weights = ASSESSMENTS.map(([, weight]) => Number(grade[weight]) || 0);
  if (Math.abs(weights.reduce((sum, weight) => sum + weight, 0) - 100) > 0.01) {
    return false;
  }
  return ASSESSMENTS.every(([mark, weight]) => (Number(grade[weight]) || 0) === 0 || (grade[mark] !== null && grade[mark] !== undefined));
}

async function facultyCanSubmitCourse(course, facultyId) {
  if (Number(course.facultyId) === facultyId) return true;
  return (await CourseSection.count({ where: { courseId: course.id, facultyId } })) > 0;
}

async function submitCourseGrades(req, res) {
  const facultyId = actorId(req);
  const courseId = Number(req.body?.courseId);
  if (!facultyId) return res.status(401).json({ message: "Authentication is required." });
  if (!Number.isInteger(courseId) || courseId < 1) return res.status(400).json({ message: "Select one valid course before submitting grades." });

  let transaction;
  try {
    const faculty = await User.findByPk(facultyId, { attributes: ["id", "firstName", "lastName", "email", "departmentId", "isActive"] });
    if (!faculty?.isActive) return res.status(403).json({ message: "Your faculty account is not active." });
    const course = await Course.findByPk(courseId, { attributes: [...COURSE_ATTRIBUTES, "facultyId"] });
    if (!course) return res.status(404).json({ message: "Course not found." });
    if (Number(course.departmentId) !== Number(faculty.departmentId)) {
      return res.status(403).json({ message: "You may submit grades only for courses in your department." });
    }
    if (!(await facultyCanSubmitCourse(course, facultyId))) {
      return res.status(403).json({ message: "This course is not assigned to you." });
    }

    const departmentHeads = await User.findAll({
      where: { role: "DEPARTMENT_HEAD", departmentId: course.departmentId, isActive: true },
      attributes: ["id"],
    });
    if (!departmentHeads.length) {
      return res.status(409).json({ message: "No active Department Head is assigned to this course's department, so grades cannot be submitted yet." });
    }

    const candidates = await Grade.findAll({
      where: {
        facultyId,
        gradeStatus: { [Op.in]: ["DRAFT", "RETURNED", "PUBLISHED"] },
      },
      include: [{ model: Enrollment, as: "enrollment", required: true, where: { courseId }, attributes: ["id", "studentId", "courseId", "courseSectionId"] }],
      order: [["id", "ASC"]],
    });
    const ready = candidates.filter(isCompleteGrade);
    const incompleteCount = candidates.length - ready.length;
    if (!ready.length) {
      return res.status(409).json({
        message: candidates.length
          ? "There are no complete grade drafts for this course. Complete all allocated assessment marks before submitting."
          : "There are no draft or returned grades for this course to submit.",
        incompleteCount,
      });
    }

    transaction = await sequelize.transaction();
    const submittedAt = new Date();
    for (const grade of ready) {
      grade.gradeStatus = "SENT_TO_DEPARTMENT_HEAD";
      grade.publishedAt = grade.publishedAt || submittedAt;
      grade.sentToDepartmentHeadAt = submittedAt;
      grade.reviewedBy = null;
      grade.reviewedAt = null;
      grade.reviewComment = null;
      await grade.save({ transaction });
    }
    const subject = `Grades submitted: ${course.courseCode}`;
    const body = `${actorName(faculty)} submitted ${ready.length} student grade${ready.length === 1 ? "" : "s"} for ${course.courseCode} — ${course.courseName}. The submission contains this course only. Open Department Grade Review to review the course batch.`;
    await Message.bulkCreate(
      departmentHeads.map((head) => ({ senderId: facultyId, recipientId: head.id, subject, body })),
      { transaction }
    );
    await transaction.commit();
    return res.status(200).json({
      message: `${ready.length} ${course.courseCode} grade${ready.length === 1 ? "" : "s"} submitted to the Department Head.`,
      submittedCount: ready.length,
      incompleteCount,
      course: { id: course.id, courseCode: course.courseCode, courseName: course.courseName },
    });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    console.error("Submit course grades error:", error);
    return res.status(500).json({ message: error.message || "Failed to submit course grades." });
  }
}

async function getSubmittedCourseGrades(req, res) {
  try {
    const role = req.user?.role;
    if (!["DEPARTMENT_HEAD", "ADMIN", "REGISTRAR"].includes(role)) {
      return res.status(403).json({ message: "Only Admins, Registrars, and Department Heads can view submitted course grades." });
    }
    const departmentId = Number(req.user?.departmentId);
    if (role === "DEPARTMENT_HEAD" && (!Number.isInteger(departmentId) || departmentId < 1)) {
      return res.status(403).json({ message: "Your Department Head account is not assigned to a department." });
    }
    const courseWhere = role === "DEPARTMENT_HEAD" ? { departmentId } : {};
    const records = await Grade.findAll({
      where: { gradeStatus: "SENT_TO_DEPARTMENT_HEAD" },
      include: [
        {
          model: Enrollment,
          as: "enrollment",
          required: true,
          where: { courseId: { [Op.ne]: null } },
          attributes: ["id", "studentId", "courseId", "courseSectionId", "year", "semester", "status"],
          include: [
            { model: Course, as: "course", required: true, where: courseWhere, attributes: COURSE_ATTRIBUTES },
            { model: Student, as: "student", required: true, attributes: ["id", "studentId", "firstName", "lastName"] },
            { model: CourseSection, as: "courseSection", required: false, attributes: ["id", "sectionCode"] },
          ],
        },
        { model: User, as: "faculty", required: false, attributes: ["id", "firstName", "lastName", "email"] },
        { model: User, as: "reviewer", required: false, attributes: ["id", "firstName", "lastName", "email"] },
      ],
      order: [["sentToDepartmentHeadAt", "ASC"], ["id", "ASC"]],
    });

    const departmentIds = [...new Set(records.map((record) => Number(record.enrollment?.course?.departmentId)).filter((id) => Number.isInteger(id) && id > 0))];
    const departments = departmentIds.length
      ? await Department.findAll({ where: { id: { [Op.in]: departmentIds } }, attributes: ["id", "code", "name"] })
      : [];
    const departmentById = new Map(departments.map((department) => [Number(department.id), department.get({ plain: true })]));

    const grouped = new Map();
    for (const record of records) {
      const row = record.get({ plain: true });
      const course = row.enrollment.course;
      const courseId = Number(course.id);
      if (!grouped.has(courseId)) {
        grouped.set(courseId, {
          course: {
            id: course.id,
            courseCode: course.courseCode,
            courseName: course.courseName,
            creditHours: course.creditHours,
            department: departmentById.get(Number(course.departmentId)) || null,
            assessmentMethod: Object.fromEntries(ASSESSMENTS.map(([, weight]) => [weight, Number(course[weight]) || 0])),
          },
          grades: [],
        });
      }
      grouped.get(courseId).grades.push({
        id: row.id,
        enrollmentId: row.enrollmentId,
        totalScore: row.totalScore,
        letterGrade: row.letterGrade,
        gradePoints: row.gradePoints,
        midExam: row.midExam,
        quiz: row.quiz,
        finalExam: row.finalExam,
        labExam: row.labExam,
        assignment: row.assignment,
        gradeStatus: row.gradeStatus,
        sentToDepartmentHeadAt: row.sentToDepartmentHeadAt,
        reviewedAt: row.reviewedAt,
        reviewer: row.reviewer,
        student: row.enrollment.student,
        faculty: row.faculty,
        sectionCode: row.enrollment.courseSection?.sectionCode || "Course-wide",
        year: row.enrollment.year,
        semester: row.enrollment.semester,
      });
    }
    const groups = Array.from(grouped.values()).sort((a, b) => String(a.course.courseCode).localeCompare(String(b.course.courseCode)));
    return res.status(200).json({ groups, count: records.length });
  } catch (error) {
    console.error("Load submitted course grades error:", error);
    return res.status(500).json({ message: "Failed to load submitted course grades." });
  }
}

async function reviewCourseSubmission(req, res) {
  const reviewerId = actorId(req);
  const courseId = Number(req.params.courseId);
  const decision = String(req.body?.decision || "").trim().toUpperCase();
  const reviewComment = String(req.body?.comment || "").trim();
  if (!reviewerId) return res.status(401).json({ message: "Authentication is required." });
  if (!Number.isInteger(courseId) || courseId < 1) return res.status(400).json({ message: "Invalid course ID." });
  if (!["APPROVE", "RETURN"].includes(decision)) return res.status(400).json({ message: "Choose Approve or Return for this course's submitted grades." });
  if (decision === "RETURN" && !reviewComment) return res.status(400).json({ message: "A comment is required when returning grades to faculty." });
  if (reviewComment.length > 1000) return res.status(400).json({ message: "Review comments must be 1,000 characters or fewer." });

  let transaction;
  try {
    const reviewer = await User.findByPk(reviewerId, { attributes: ["id", "firstName", "lastName", "email", "role", "departmentId", "isActive"] });
    if (!reviewer?.isActive || !["ADMIN", "REGISTRAR", "DEPARTMENT_HEAD"].includes(reviewer.role)) {
      return res.status(403).json({ message: "Only an active Administrator, Registrar, or Department Head can approve or return course grades." });
    }
    const course = await Course.findByPk(courseId, { attributes: COURSE_ATTRIBUTES });
    if (!course) return res.status(404).json({ message: "Course not found." });
    if (reviewer.role === "DEPARTMENT_HEAD" && Number(reviewer.departmentId) !== Number(course.departmentId)) {
      return res.status(403).json({ message: "Department Heads may review grades only for courses in their assigned department." });
    }
    const records = await Grade.findAll({
      where: { gradeStatus: "SENT_TO_DEPARTMENT_HEAD" },
      include: [{ model: Enrollment, as: "enrollment", required: true, where: { courseId }, attributes: ["id", "courseId"] }],
      order: [["id", "ASC"]],
    });
    if (!records.length) return res.status(409).json({ message: "There are no pending submitted grades for this course." });

    transaction = await sequelize.transaction();
    const reviewedAt = new Date();
    const perFaculty = new Map();
    for (const grade of records) {
      grade.gradeStatus = decision === "APPROVE" ? "APPROVED" : "RETURNED";
      grade.reviewedBy = reviewerId;
      grade.reviewedAt = reviewedAt;
      grade.reviewComment = reviewComment || null;
      grade.dateAwarded = decision === "APPROVE" ? reviewedAt : null;
      await grade.save({ transaction });
      const facultyId = Number(grade.facultyId);
      if (facultyId > 0) perFaculty.set(facultyId, (perFaculty.get(facultyId) || 0) + 1);
    }
    const facultyUsers = await User.findAll({ where: { id: { [Op.in]: [...perFaculty.keys()] }, isActive: true }, attributes: ["id"] });
    const activeFacultyIds = new Set(facultyUsers.map((person) => Number(person.id)));
    const verb = decision === "APPROVE" ? "approved" : "returned";
    const commentText = decision === "RETURN" ? ` Department Head comment: ${reviewComment}` : "";
    const messages = [...perFaculty.entries()]
      .filter(([facultyId]) => activeFacultyIds.has(facultyId))
      .map(([facultyId, count]) => ({
        senderId: reviewerId,
        recipientId: facultyId,
        subject: `Course grades ${verb}: ${course.courseCode}`,
        body: `${actorName(reviewer)} ${verb} ${count} submitted student grade${count === 1 ? "" : "s"} for ${course.courseCode} — ${course.courseName}.${commentText}`,
      }));
    if (messages.length) await Message.bulkCreate(messages, { transaction });
    await transaction.commit();
    return res.status(200).json({
      message: `${records.length} ${course.courseCode} grade${records.length === 1 ? "" : "s"} ${verb}.`,
      reviewedCount: records.length,
      decision,
      course: { id: course.id, courseCode: course.courseCode, courseName: course.courseName },
    });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    console.error("Review course grade submission error:", error);
    return res.status(500).json({ message: error.message || "Failed to review submitted course grades." });
  }
}

module.exports = { submitCourseGrades, getSubmittedCourseGrades, reviewCourseSubmission, isCompleteGrade };
