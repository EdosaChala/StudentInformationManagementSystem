const sequelize = require("../config/database");

// ============================================================
// CORE MODELS
// ============================================================

const User = require("./User");
const Student = require("./Student");
const Course = require("./Course");
const Enrollment = require("./Enrollment");
const Grade = require("./Grade");
const Graduation = require("./Graduation");
const GpaRecord = require("./GpaRecord");
const SemesterRegistration = require("./SemesterRegistration");

// ============================================================
// COURSE SLIP MODELS
// ============================================================

const CourseSlipBatch = require("./CourseSlipBatch");
const CourseSlip = require("./CourseSlip");
const CourseSlipItem = require("./CourseSlipItem");

// ============================================================
// NOTIFICATION / ACADEMIC MODELS
// ============================================================

const Notification = require("./Notification");
const Message = require("./Message");
const CoursePrerequisite = require("./CoursePrerequisite");
const AcademicTerm = require("./AcademicTerm");
const CourseSection = require("./CourseSection");

// ============================================================
// AUDIT / GRADUATION MODELS
// ============================================================

const AuditLog = require("./AuditLog");
const GraduationRequirement = require("./GraduationRequirement");
const GradeChangeRequest = require("./GradeChangeRequest");

// ============================================================
// ORGANIZATION MODELS
// ============================================================

const College = require("./College");
const Department = require("./Department");
const Program = require("./Program");
const Curriculum = require("./Curriculum");
const CurriculumCourse = require("./CurriculumCourse");

// ============================================================
// FRESHMAN REGISTRATION MODELS
// ============================================================

const FreshmanApplication = require("./FreshmanApplication");
const FreshmanDocument = require("./FreshmanDocument");
const FreshmanEligibility = require("./FreshmanEligibility");
const FreshmanProgression = require("./FreshmanProgression");
const FreshmanDepartmentCapacity = require("./FreshmanDepartmentCapacity");
const PasswordResetCode = require("./PasswordResetCode");

// ============================================================
// USER <-> STUDENT
// ============================================================

User.hasOne(Student, {
  foreignKey: "userId",
  as: "student",
  onDelete: "CASCADE",
});

Student.belongsTo(User, {
  foreignKey: "userId",
  as: "user",
});

Student.hasMany(SemesterRegistration, {
  foreignKey: "studentId",
  as: "semesterRegistrations",
  onDelete: "CASCADE",
});

SemesterRegistration.belongsTo(Student, {
  foreignKey: "studentId",
  as: "student",
});

AcademicTerm.hasMany(SemesterRegistration, {
  foreignKey: "academicTermId",
  as: "semesterRegistrations",
  onDelete: "CASCADE",
});

SemesterRegistration.belongsTo(AcademicTerm, {
  foreignKey: "academicTermId",
  as: "academicTerm",
});

Student.hasOne(FreshmanProgression, {
  foreignKey: "studentId",
  as: "freshmanProgression",
  onDelete: "CASCADE",
});

FreshmanProgression.belongsTo(Student, {
  foreignKey: "studentId",
  as: "student",
});

Department.hasMany(FreshmanDepartmentCapacity, {
  foreignKey: "departmentId",
  as: "freshmanCapacities",
  onDelete: "CASCADE",
});

FreshmanDepartmentCapacity.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});

Department.hasMany(FreshmanProgression, {
  foreignKey: "allocatedDepartmentId",
  as: "freshmanAllocations",
  onDelete: "SET NULL",
});

FreshmanProgression.belongsTo(Department, {
  foreignKey: "allocatedDepartmentId",
  as: "allocatedDepartment",
});

User.hasMany(FreshmanProgression, {
  foreignKey: "aptitudeRecordedBy",
  as: "recordedFreshmanAptitudeScores",
  onDelete: "SET NULL",
});

FreshmanProgression.belongsTo(User, {
  foreignKey: "aptitudeRecordedBy",
  as: "aptitudeRecorder",
});

User.hasMany(FreshmanDepartmentCapacity, {
  foreignKey: "updatedBy",
  as: "updatedFreshmanCapacities",
  onDelete: "SET NULL",
});

FreshmanDepartmentCapacity.belongsTo(User, {
  foreignKey: "updatedBy",
  as: "updater",
});

// ============================================================
// USER <-> DEPARTMENT
// ============================================================

User.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
  onDelete: "SET NULL",
});

Department.hasMany(User, {
  foreignKey: "departmentId",
  as: "users",
});

// ============================================================
// COLLEGE <-> COLLEGE ACCOUNT
// ============================================================
College.hasMany(User, {
  foreignKey: "collegeId",
  as: "accounts",
  onDelete: "SET NULL",
});
User.belongsTo(College, {
  foreignKey: "collegeId",
  as: "college",
  onDelete: "SET NULL",
});
// ============================================================
// COLLEGE <-> DEPARTMENT
// ============================================================

College.hasMany(Department, {
  foreignKey: "collegeId",
  as: "departments",
  onDelete: "CASCADE",
});

Department.belongsTo(College, {
  foreignKey: "collegeId",
  as: "college",
});
// ============================================================
// DEPARTMENT <-> PROGRAM
// ============================================================

Department.hasMany(Program, {
  foreignKey: "departmentId",
  as: "programs",
  onDelete: "CASCADE",
});

Program.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});

// ============================================================
// PROGRAM <-> STUDENT
// ============================================================

Program.hasMany(Student, {
  foreignKey: "programId",
  as: "students",
  onDelete: "SET NULL",
});

Student.belongsTo(Program, {
  foreignKey: "programId",
  as: "program",
});

// ============================================================
// CURRICULUM <-> PROGRAM
// ============================================================

Program.hasMany(Curriculum, {
  foreignKey: "programId",
  as: "curricula",
  onDelete: "CASCADE",
});

Curriculum.belongsTo(Program, {
  foreignKey: "programId",
  as: "program",
});

// ============================================================
// CURRICULUM <-> STUDENT
// ============================================================

Curriculum.hasMany(Student, {
  foreignKey: "curriculumId",
  as: "students",
  onDelete: "SET NULL",
});

Student.belongsTo(Curriculum, {
  foreignKey: "curriculumId",
  as: "curriculum",
});

// ============================================================
// CURRICULUM <-> COURSE
// ============================================================

Curriculum.belongsToMany(Course, {
  through: CurriculumCourse,
  foreignKey: "curriculumId",
  otherKey: "courseId",
  as: "courses",
});

Course.belongsToMany(Curriculum, {
  through: CurriculumCourse,
  foreignKey: "courseId",
  otherKey: "curriculumId",
  as: "curricula",
});

// ============================================================
// STUDENT <-> ENROLLMENT
// ============================================================

Student.hasMany(Enrollment, {
  foreignKey: "studentId",
  as: "enrollments",
  onDelete: "CASCADE",
});

Enrollment.belongsTo(Student, {
  foreignKey: "studentId",
  as: "student",
});

// ============================================================
// COURSE <-> ENROLLMENT
// ============================================================

Course.hasMany(Enrollment, {
  foreignKey: "courseId",
  as: "enrollments",
  onDelete: "CASCADE",
});

Enrollment.belongsTo(Course, {
  foreignKey: "courseId",
  as: "course",
});

// ============================================================
// ENROLLMENT <-> GRADE
// ============================================================

Enrollment.hasOne(Grade, {
  foreignKey: "enrollmentId",
  as: "grade",
  onDelete: "CASCADE",
});

Grade.belongsTo(Enrollment, {
  foreignKey: "enrollmentId",
  as: "enrollment",
});

// ============================================================
// STUDENT <-> GRADE
// ============================================================

Student.hasMany(Grade, {
  foreignKey: "studentId",
  as: "grades",
  onDelete: "CASCADE",
});

Grade.belongsTo(Student, {
  foreignKey: "studentId",
  as: "student",
});

// ============================================================
// COURSE <-> GRADE
// ============================================================

Course.hasMany(Grade, {
  foreignKey: "courseId",
  as: "grades",
  onDelete: "CASCADE",
});

Grade.belongsTo(Course, {
  foreignKey: "courseId",
  as: "course",
});
// ============================================================
// GRADE <-> LECTURE / USER
// ============================================================

User.hasMany(Grade, {
  foreignKey: "facultyId",
  as: "gradesEntered",
});

Grade.belongsTo(User, {
  foreignKey: "facultyId",
  as: "faculty",
});

Grade.belongsTo(User, {
  foreignKey: "reviewedBy",
  as: "reviewer",
});
// ============================================================
// GRADE <-> GRADE CHANGE REQUEST
// ============================================================

Grade.hasMany(GradeChangeRequest, {
  foreignKey: "gradeId",
  as: "changeRequests",
  onDelete: "CASCADE",
});

GradeChangeRequest.belongsTo(Grade, {
  foreignKey: "gradeId",
  as: "grade",
});
// ============================================================
// COURSE <-> LECTURE (User)
// ============================================================

Course.belongsTo(User, {
  foreignKey: "facultyId",
  as: "faculty",
  onDelete: "SET NULL",
});

User.hasMany(Course, {
  foreignKey: "facultyId",
  as: "coursesOwned",
});
// ============================================================
// COURSE <-> PREREQUISITE
// ============================================================

Course.belongsToMany(Course, {
  through: CoursePrerequisite,
  as: "prerequisites",
  foreignKey: "courseId",
  otherKey: "prerequisiteCourseId",
});

Course.belongsToMany(Course, {
  through: CoursePrerequisite,
  as: "dependentCourses",
  foreignKey: "prerequisiteCourseId",
  otherKey: "courseId",
});

// ============================================================
// COURSE <-> COURSE SECTION
// ============================================================

Course.hasMany(CourseSection, {
  foreignKey: "courseId",
  as: "sections",
  onDelete: "CASCADE",
});

CourseSection.belongsTo(Course, {
  foreignKey: "courseId",
  as: "course",
});

// ============================================================
// ACADEMIC TERM <-> COURSE SECTION
// ============================================================

AcademicTerm.hasMany(CourseSection, {
  foreignKey: "academicTermId",
  as: "sections",
  onDelete: "CASCADE",
});

CourseSection.belongsTo(AcademicTerm, {
  foreignKey: "academicTermId",
  as: "academicTerm",
});

// ============================================================
// COURSE SECTION <-> LECTURE (USER)
// ============================================================

CourseSection.belongsTo(User, {
  foreignKey: "facultyId",
  as: "faculty",
  onDelete: "SET NULL",
});

User.hasMany(CourseSection, {
  foreignKey: "facultyId",
  as: "assignedSections",
});

// ============================================================
// COURSE SECTION <-> ENROLLMENT
// ============================================================

CourseSection.hasMany(Enrollment, {
  foreignKey: "courseSectionId",
  as: "enrollments",
  onDelete: "CASCADE",
});

Enrollment.belongsTo(CourseSection, {
  foreignKey: "courseSectionId",
  as: "courseSection",
});

// ============================================================
// STUDENT <-> GRADUATION
// ============================================================

Student.hasMany(Graduation, {
  foreignKey: "studentId",
  as: "graduations",
  onDelete: "CASCADE",
});

Graduation.belongsTo(Student, {
  foreignKey: "studentId",
  as: "student",
});

// ============================================================
// STUDENT <-> COURSE SLIP
// ============================================================

Student.hasMany(CourseSlip, {
  foreignKey: "studentId",
  as: "courseSlips",
  onDelete: "CASCADE",
});

CourseSlip.belongsTo(Student, {
  foreignKey: "studentId",
  as: "student",
});

// ============================================================
// COURSE SLIP BATCH <-> COURSE SLIP
// ============================================================

Department.hasMany(CourseSlipBatch, {
  foreignKey: "departmentId",
  as: "courseSlipBatches",
});

CourseSlipBatch.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});

AcademicTerm.hasMany(CourseSlipBatch, {
  foreignKey: "academicTermId",
  as: "courseSlipBatches",
});

CourseSlipBatch.belongsTo(AcademicTerm, {
  foreignKey: "academicTermId",
  as: "academicTerm",
});

User.hasMany(CourseSlipBatch, {
  foreignKey: "generatedBy",
  as: "generatedCourseSlipBatches",
});

CourseSlipBatch.belongsTo(User, {
  foreignKey: "generatedBy",
  as: "generator",
});

CourseSlipBatch.hasMany(CourseSlip, {
  foreignKey: "batchId",
  as: "slips",
  onDelete: "CASCADE",
});

CourseSlip.belongsTo(CourseSlipBatch, {
  foreignKey: "batchId",
  as: "batch",
});

// ============================================================
// COURSE SLIP <-> COURSE SLIP ITEM
// ============================================================

CourseSlip.hasMany(CourseSlipItem, {
  foreignKey: "courseSlipId",
  as: "items",
  onDelete: "CASCADE",
});

CourseSlipItem.belongsTo(CourseSlip, {
  foreignKey: "courseSlipId",
  as: "courseSlip",
});

// ============================================================
// COURSE SLIP ITEM <-> COURSE
// ============================================================

Course.hasMany(CourseSlipItem, {
  foreignKey: "courseId",
  as: "courseSlipItems",
  onDelete: "CASCADE",
});

CourseSlipItem.belongsTo(Course, {
  foreignKey: "courseId",
  as: "course",
});

// ============================================================
// GPA RECORD <-> STUDENT / ACADEMIC TERM / RECORDER
// ============================================================

Student.hasMany(GpaRecord, {
  foreignKey: "studentId",
  as: "gpaRecords",
  onDelete: "CASCADE",
});

GpaRecord.belongsTo(Student, {
  foreignKey: "studentId",
  as: "student",
});

AcademicTerm.hasMany(GpaRecord, {
  foreignKey: "academicTermId",
  as: "gpaRecords",
  onDelete: "CASCADE",
});

GpaRecord.belongsTo(AcademicTerm, {
  foreignKey: "academicTermId",
  as: "academicTerm",
});

User.hasMany(GpaRecord, {
  foreignKey: "recordedBy",
  as: "recordedGpaRecords",
  onDelete: "SET NULL",
});

GpaRecord.belongsTo(User, {
  foreignKey: "recordedBy",
  as: "recorder",
});

// ============================================================
// USER <-> NOTIFICATION
// ============================================================

User.hasMany(Notification, {
  foreignKey: "userId",
  as: "notifications",
  onDelete: "CASCADE",
});

Notification.belongsTo(User, {
  foreignKey: "userId",
  as: "user",
});

// ============================================================
// USER <-> PRIVATE MESSAGE
// ============================================================

User.hasMany(Message, {
  foreignKey: "senderId",
  as: "sentMessages",
  onDelete: "CASCADE",
});
User.hasMany(Message, {
  foreignKey: "recipientId",
  as: "receivedMessages",
  onDelete: "CASCADE",
});
Message.belongsTo(User, {
  foreignKey: "senderId",
  as: "sender",
});
Message.belongsTo(User, {
  foreignKey: "recipientId",
  as: "recipient",
});

// ============================================================
// USER <-> AUDIT LOG
// ============================================================

User.hasMany(AuditLog, {
  foreignKey: "userId",
  as: "auditLogs",
  onDelete: "SET NULL",
});

AuditLog.belongsTo(User, {
  foreignKey: "userId",
  as: "user",
});

// ============================================================
// USER <-> GRADE CHANGE REQUEST
// ============================================================

User.hasMany(GradeChangeRequest, {
  foreignKey: "requestedBy",
  as: "gradeChangeRequests",
  onDelete: "SET NULL",
});

GradeChangeRequest.belongsTo(User, {
  foreignKey: "requestedBy",
  as: "requester",
});

User.hasMany(GradeChangeRequest, {
  foreignKey: "reviewedBy",
  as: "reviewedGradeChangeRequests",
  onDelete: "SET NULL",
});

GradeChangeRequest.belongsTo(User, {
  foreignKey: "reviewedBy",
  as: "reviewer",
});

// Change requests reference their student and course through the associated
// Grade and Enrollment. Avoid duplicate implicit studentId/courseId columns
// on grade_change_requests, which are not part of the persisted request model.

// ============================================================
// GRADUATION REQUIREMENT <-> PROGRAM
// ============================================================

Program.hasMany(GraduationRequirement, {
  foreignKey: "programId",
  as: "graduationRequirements",
  onDelete: "CASCADE",
});

GraduationRequirement.belongsTo(Program, {
  foreignKey: "programId",
  as: "program",
});

// ============================================================
// FRESHMAN APPLICATION <-> USER
// ============================================================

User.hasMany(FreshmanApplication, {
  foreignKey: "userId",
  as: "freshmanApplications",
  onDelete: "CASCADE",
});

FreshmanApplication.belongsTo(User, {
  foreignKey: "userId",
  as: "user",
});

// ============================================================
// FRESHMAN APPLICATION <-> DOCUMENTS
// ============================================================

FreshmanApplication.hasMany(FreshmanDocument, {
  foreignKey: "applicationId",
  as: "documents",
  onDelete: "CASCADE",
});

FreshmanDocument.belongsTo(FreshmanApplication, {
  foreignKey: "applicationId",
  as: "application",
});

// ============================================================
// FRESHMAN APPLICATION <-> REVIEWER
// ============================================================

User.hasMany(FreshmanApplication, {
  foreignKey: "reviewedBy",
  as: "reviewedFreshmanApplications",
  onDelete: "SET NULL",
});

FreshmanApplication.belongsTo(User, {
  foreignKey: "reviewedBy",
  as: "reviewer",
});

// ============================================================
// EXPORT EVERYTHING
// ============================================================

module.exports = {
  sequelize,

  // Core
  User,
  Student,
  Course,
  Enrollment,
  Grade,
  Graduation,
  GpaRecord,
  SemesterRegistration,

  // Course slip
  CourseSlipBatch,
  CourseSlip,
  CourseSlipItem,

  // Academic
  Notification,
  Message,
  CoursePrerequisite,
  AcademicTerm,
  CourseSection,

  // Audit / graduation
  AuditLog,
  GraduationRequirement,
  GradeChangeRequest,

  // Organization
  College,
  Department,
  Program,
  Curriculum,
  CurriculumCourse,

  // Freshman registration
  FreshmanApplication,
  FreshmanDocument,
  FreshmanEligibility,
  FreshmanProgression,
  FreshmanDepartmentCapacity,
  PasswordResetCode,
};
