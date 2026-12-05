const assert = require("node:assert/strict");
const { AcademicTerm } = require("../models");

const startAttribute = AcademicTerm.rawAttributes.penaltyRegistrationStart;
const endAttribute = AcademicTerm.rawAttributes.penaltyRegistrationEnd;

assert.ok(startAttribute, "penalty registration start must be a mapped database attribute");
assert.ok(endAttribute, "penalty registration end must be a mapped database attribute");
assert.equal(startAttribute.type.key, "DATEONLY");
assert.equal(endAttribute.type.key, "DATEONLY");
assert.equal(startAttribute.allowNull, true);
assert.equal(endAttribute.allowNull, true);

const term = AcademicTerm.build({
  academicYear: 2026,
  semester: "I",
  startDate: "2026-09-15",
  endDate: "2027-02-15",
  registrationStart: "2026-09-15",
  registrationEnd: "2026-10-15",
  penaltyRegistrationStart: "2026-10-16",
  penaltyRegistrationEnd: "2026-10-20",
});
const serialized = term.toJSON();
assert.equal(serialized.penaltyRegistrationStart, "2026-10-16");
assert.equal(serialized.penaltyRegistrationEnd, "2026-10-20");

console.log("Academic term penalty registration date model tests passed.");
