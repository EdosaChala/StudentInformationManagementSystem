const express = require("express");

const {
  getReports,
} = require("../controllers/reportController");

const {
  authenticateToken,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| REPORTS
|--------------------------------------------------------------------------
|
| GET /api/reports
|
| Authorized roles:
|   ADMIN
|   REGISTRAR
|   DEPARTMENT_HEAD
|   LECTURE
|
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  authenticateToken,
  authorizeRoles(
    "ADMIN",
    "REGISTRAR",
    "DEPARTMENT_HEAD",
    "LECTURE"
  ),
  getReports
);

/*
|--------------------------------------------------------------------------
| EXPORT
|--------------------------------------------------------------------------
*/

module.exports = router;