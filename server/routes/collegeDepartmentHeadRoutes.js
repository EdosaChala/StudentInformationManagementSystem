const express = require("express");
const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const {
  getCollegeDepartmentDirectory,
  getDepartmentHeadManagement,
  setDepartmentHead,
} = require("../controllers/collegeDepartmentHeadController");

const router = express.Router();
router.use(authenticateToken, authorizeRoles("COLLEAGUE_DEAN"));
router.get("/directory", getCollegeDepartmentDirectory);
router.get("/", getDepartmentHeadManagement);
router.put("/:departmentId", setDepartmentHead);

module.exports = router;
