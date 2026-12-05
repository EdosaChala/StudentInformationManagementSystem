const express = require("express");
const {
  listGpaRecords,
  getGpaDetail,
  getStudentGpaHistory,
  upsertGpaRecord,
  exportGpaRecords,
} = require("../controllers/gpaRecordController");
const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const router = express.Router();
const staffOnly = [authenticateToken, authorizeRoles("ADMIN", "REGISTRAR")];

router.get("/", ...staffOnly, listGpaRecords);
router.get("/export", ...staffOnly, exportGpaRecords);
router.get("/students/:studentId/history", ...staffOnly, getStudentGpaHistory);
router.get("/:studentId/:academicTermId", ...staffOnly, getGpaDetail);
router.post("/", ...staffOnly, upsertGpaRecord);

module.exports = router;
