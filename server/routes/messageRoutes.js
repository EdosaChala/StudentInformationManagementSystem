const express = require("express");
const {
  getInbox,
  sendMessage,
  markMessageRead,
  markNotificationRead,
  markAllMessagesRead,
} = require("../controllers/messageController");
const { authenticateToken } = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authenticateToken);
router.get("/inbox", getInbox);
router.post("/", sendMessage);
router.patch("/read-all", markAllMessagesRead);
router.patch("/notifications/:id/read", markNotificationRead);
router.patch("/:id/read", markMessageRead);

module.exports = router;
