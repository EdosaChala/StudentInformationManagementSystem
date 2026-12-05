const express = require("express");
const {
  register,
  login,
  changePassword,
  forgotPassword,
  resetPasswordHandler,
} = require("../controllers/authController");
const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/change-password", authenticateToken, changePassword);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPasswordHandler);

module.exports = router;
