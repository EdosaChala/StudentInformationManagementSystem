const assert = require("node:assert/strict");
const { test } = require("node:test");
const { isCompleteGrade } = require("../controllers/gradeSubmissionController");

const completeGrade = {
  midExam: 28,
  midExamWeight: 30,
  quiz: 4,
  quizWeight: 5,
  finalExam: 47,
  finalExamWeight: 50,
  labExam: null,
  labExamWeight: 0,
  assignment: 14,
  assignmentWeight: 15,
  totalScore: 93,
  letterGrade: "A+",
  gradePoints: 4,
};

test("course submission accepts a complete grade with exactly 100% allocation", () => {
  assert.equal(isCompleteGrade(completeGrade), true);
});

test("course submission rejects drafts missing a mark for an allocated assessment", () => {
  assert.equal(isCompleteGrade({
    ...completeGrade,
    assignment: null,
    totalScore: null,
    letterGrade: null,
    gradePoints: null,
  }), false);
});

test("course submission rejects grades whose allocations do not total 100%", () => {
  assert.equal(isCompleteGrade({ ...completeGrade, assignmentWeight: 14 }), false);
});
