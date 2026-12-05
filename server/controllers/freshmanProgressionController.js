const { Student } = require("../models");
const {
  getFreshmanProgression,
  getFreshmanProgressionCandidates,
  getFreshmanDepartmentCapacities,
  saveFreshmanDepartmentCapacity,
  allocateFreshmanDepartments,
  manuallyAssignFreshmanDepartment,
  saveDepartmentPreferences,
} = require("../services/freshmanProgressionService");

async function getMyProgression(req, res) {
  try {
    const student = await Student.findOne({ where: { userId: req.user?.id } });
    if (!student) {
      return res.status(404).json({ message: "Student profile was not found for this account." });
    }
    const progression = await getFreshmanProgression(student.id);
    return res.json({ progression });
  } catch (error) {
    console.error("Get my freshman progression error:", error);
    return res.status(500).json({ message: "Failed to load freshman progression." });
  }
}

async function saveMyPreferences(req, res) {
  try {
    const student = await Student.findOne({ where: { userId: req.user?.id } });
    if (!student) {
      return res.status(404).json({ message: "Student profile was not found for this account." });
    }
    const progression = await saveDepartmentPreferences(student.id, req.body?.departmentIds);
    return res.json({
      message: "Ranked department preferences saved successfully.",
      progression,
    });
  } catch (error) {
    console.error("Save freshman department preferences error:", error);
    const status = /not found/i.test(error.message) ? 404 : 400;
    return res.status(status).json({ message: error.message || "Failed to save department preferences." });
  }
}

async function listProgressionCandidates(req, res) {
  try {
    const candidates = await getFreshmanProgressionCandidates();
    return res.json({ count: candidates.length, candidates });
  } catch (error) {
    console.error("List freshman progression candidates error:", error);
    return res.status(500).json({ message: "Failed to load freshman placement candidates." });
  }
}

async function listDepartmentCapacities(req, res) {
  try {
    const summary = await getFreshmanDepartmentCapacities(req.query?.academicYear);
    return res.json(summary);
  } catch (error) {
    console.error("List freshman department capacities error:", error);
    return res.status(500).json({ message: "Failed to load department capacities." });
  }
}

async function updateDepartmentCapacity(req, res) {
  try {
    const departmentId = Number(req.params.departmentId);
    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      return res.status(400).json({ message: "A valid department ID is required." });
    }
    const summary = await saveFreshmanDepartmentCapacity(
      departmentId,
      req.body?.academicYear,
      req.body?.capacity,
      req.user?.id
    );
    return res.json({ message: "Department capacity saved.", ...summary });
  } catch (error) {
    console.error("Update freshman department capacity error:", error);
    const status = /not found/i.test(error.message) ? 404 : 400;
    return res.status(status).json({ message: error.message || "Failed to save department capacity." });
  }
}

async function allocateDepartments(req, res) {
  try {
    const result = await allocateFreshmanDepartments(req.body?.academicYear);
    return res.json(result);
  } catch (error) {
    console.error("Allocate freshman departments error:", error);
    return res.status(400).json({ message: error.message || "Failed to allocate Freshman departments." });
  }
}

async function assignDepartmentManually(req, res) {
  const studentId = Number(req.params.studentId);
  const departmentId = Number(req.body?.departmentId);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    return res.status(400).json({ message: "A valid student ID is required." });
  }
  try {
    const progression = await manuallyAssignFreshmanDepartment(studentId, departmentId);
    return res.json({
      message: `Student manually assigned to ${progression.allocatedDepartmentName}${progression.selectedProgramName ? ` with program ${progression.selectedProgramName}` : ""}.`,
      progression,
    });
  } catch (error) {
    console.error("Manual freshman department assignment error:", error);
    const status = /not found/i.test(error.message) ? 404 : 400;
    return res.status(status).json({ message: error.message || "Failed to assign department." });
  }
}

module.exports = {
  getMyProgression,
  saveMyPreferences,
  listProgressionCandidates,
  listDepartmentCapacities,
  updateDepartmentCapacity,
  allocateDepartments,
  assignDepartmentManually,
};
