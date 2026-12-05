const sequelize = require("../config/db");

const Faculty = require("./Faculty");
const Course = require("./Course");
const FacultyCourse = require("./FacultyCourse");

const FreshmanApplication = require("./FreshmanApplication");
const FreshmanDocument = require("./FreshmanDocument");

// ===============================
// Faculty ↔ Course
// ===============================

Faculty.belongsToMany(Course, {
  through: FacultyCourse,
  foreignKey: "facultyId",
  otherKey: "courseId",
  as: "courses",
});

Course.belongsToMany(Faculty, {
  through: FacultyCourse,
  foreignKey: "courseId",
  otherKey: "facultyId",
  as: "faculty",
});

Faculty.hasMany(FacultyCourse, {
  foreignKey: "facultyId",
  as: "teachingAssignments",
});

FacultyCourse.belongsTo(Course, {
  foreignKey: "courseId",
  as: "course",
});

FacultyCourse.belongsTo(Faculty, {
  foreignKey: "facultyId",
  as: "faculty",
});

// ===============================
// Freshman Application ↔ Documents
// ===============================

FreshmanApplication.hasMany(FreshmanDocument, {
  foreignKey: "applicationId",
  as: "documents",
  onDelete: "CASCADE",
  hooks: true,
});

FreshmanDocument.belongsTo(FreshmanApplication, {
  foreignKey: "applicationId",
  as: "application",
});

// ===============================
// Export
// ===============================

module.exports = {
  sequelize,

  Faculty,
  Course,
  FacultyCourse,

  FreshmanApplication,
  FreshmanDocument,
};