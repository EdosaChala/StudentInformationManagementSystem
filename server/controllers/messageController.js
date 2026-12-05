const { fn, col, where } = require("sequelize");
const { Message, Notification, User, Student } = require("../models");
const { isValidGmailEmail } = require("../utils/emailValidation");

const senderFields = ["id", "firstName", "lastName", "email", "role"];

function authenticatedId(req) {
  const id = Number(req.user?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function getInbox(req, res) {
  try {
    const recipientId = authenticatedId(req);
    if (!recipientId) {
      return res.status(401).json({ message: "Authentication is required." });
    }
    const [messages, notifications, unreadMessages, unreadNotifications] = await Promise.all([
      Message.findAll({
        where: { recipientId },
        include: [{ model: User, as: "sender", attributes: senderFields }],
        order: [["createdAt", "DESC"], ["id", "DESC"]],
        limit: 40,
      }),
      Notification.findAll({
        where: { userId: recipientId },
        order: [["createdAt", "DESC"], ["id", "DESC"]],
        limit: 40,
      }),
      Message.count({ where: { recipientId, isRead: false } }),
      Notification.count({ where: { userId: recipientId, isRead: false } }),
    ]);
    const inboxItems = [
      ...messages.map((item) => ({ ...item.get({ plain: true }), sourceType: "MESSAGE" })),
      ...notifications.map((item) => ({
        id: item.id,
        sourceType: "NOTIFICATION",
        subject: item.title,
        body: item.message,
        type: item.type,
        link: item.link,
        isRead: item.isRead,
        readAt: item.readAt,
        createdAt: item.createdAt,
        sender: null,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return res.status(200).json({ messages: inboxItems.slice(0, 40), unreadCount: unreadMessages + unreadNotifications });
  } catch (error) {
    console.error("Load message inbox error:", error);
    return res.status(500).json({ message: "Failed to load your message inbox." });
  }
}

async function sendMessage(req, res) {
  try {
    const senderId = authenticatedId(req);
    if (!senderId) {
      return res.status(401).json({ message: "Authentication is required." });
    }
    const recipientEmail = String(req.body?.recipientEmail || "").trim().toLowerCase();
    const subject = String(req.body?.subject || "").trim();
    const body = String(req.body?.body || "").trim();
    if (!recipientEmail || !isValidGmailEmail(recipientEmail)) {
      return res.status(400).json({ message: "Enter the recipient's valid Gmail address ending in @gmail.com." });
    }
    if (!subject || subject.length > 180) {
      return res.status(400).json({ message: "Subject is required and must be 180 characters or fewer." });
    }
    if (!body || body.length > 5000) {
      return res.status(400).json({ message: "Message text is required and must be 5,000 characters or fewer." });
    }

    const [sender, accountRecipient] = await Promise.all([
      User.findByPk(senderId, { attributes: ["id", "isActive"] }),
      User.findOne({
        where: where(
          fn("LOWER", fn("TRIM", col("email"))),
          recipientEmail
        ),
        attributes: ["id", "email", "isActive"],
      }),
    ]);
    if (!sender?.isActive) {
      return res.status(403).json({ message: "Your account is not active." });
    }

    let recipient = accountRecipient;
    let linkedStudentProfile = null;
    if (!recipient) {
      linkedStudentProfile = await Student.findOne({
        where: where(
          fn("LOWER", fn("TRIM", col("Student.email"))),
          recipientEmail
        ),
        attributes: ["id", "userId", "email"],
        include: [{
          model: User,
          as: "user",
          attributes: ["id", "email", "isActive"],
          required: false,
        }],
      });
      recipient = linkedStudentProfile?.user || null;
    }

    if (!recipient) {
      return res.status(404).json({
        message: linkedStudentProfile
          ? "A student profile matches this email, but it is not linked to a SIMS login account. Ask a SIMS administrator to link or create the account."
          : "We couldn't find a SIMS account or linked student profile with that email. Check the address and try again.",
      });
    }
    if (!recipient.isActive) {
      return res.status(403).json({
        message: "This SIMS account is inactive. Ask a SIMS administrator to activate it before sending a message.",
      });
    }
    if (Number(recipient.id) === senderId) {
      return res.status(400).json({ message: "You cannot send a message to yourself." });
    }

    const created = await Message.create({ senderId, recipientId: recipient.id, subject, body });
    const message = await Message.findByPk(created.id, {
      include: [{ model: User, as: "sender", attributes: senderFields }],
    });
    return res.status(201).json({ message: "Message sent.", item: message });
  } catch (error) {
    console.error("Send message error:", error);
    return res.status(500).json({ message: "Failed to send the message." });
  }
}

async function markMessageRead(req, res) {
  try {
    const recipientId = authenticatedId(req);
    if (!recipientId) {
      return res.status(401).json({ message: "Authentication is required." });
    }
    const messageId = Number(req.params.id);
    if (!Number.isInteger(messageId) || messageId < 1) {
      return res.status(400).json({ message: "Invalid message ID." });
    }
    const [updated] = await Message.update(
      { isRead: true, readAt: new Date() },
      { where: { id: messageId, recipientId, isRead: false } }
    );
    if (!updated) {
      const existing = await Message.findOne({ where: { id: messageId, recipientId } });
      if (!existing) {
        return res.status(404).json({ message: "Message not found in your inbox." });
      }
    }
    return res.status(200).json({ message: "Message marked as read." });
  } catch (error) {
    console.error("Mark message read error:", error);
    return res.status(500).json({ message: "Failed to update message read status." });
  }
}

async function markNotificationRead(req, res) {
  try {
    const recipientId = authenticatedId(req);
    if (!recipientId) {
      return res.status(401).json({ message: "Authentication is required." });
    }
    const notificationId = Number(req.params.id);
    if (!Number.isInteger(notificationId) || notificationId < 1) {
      return res.status(400).json({ message: "Invalid notification ID." });
    }
    const [updated] = await Notification.update(
      { isRead: true, readAt: new Date() },
      { where: { id: notificationId, userId: recipientId, isRead: false } }
    );
    if (!updated) {
      const existing = await Notification.findOne({ where: { id: notificationId, userId: recipientId } });
      if (!existing) return res.status(404).json({ message: "Notification not found in your inbox." });
    }
    return res.status(200).json({ message: "Notification marked as read." });
  } catch (error) {
    console.error("Mark notification read error:", error);
    return res.status(500).json({ message: "Failed to update notification read status." });
  }
}

async function markAllMessagesRead(req, res) {
  try {
    const recipientId = authenticatedId(req);
    if (!recipientId) {
      return res.status(401).json({ message: "Authentication is required." });
    }
    const [updatedMessages] = await Message.update(
      { isRead: true, readAt: new Date() },
      { where: { recipientId, isRead: false } }
    );
    const [updatedNotifications] = await Notification.update(
      { isRead: true, readAt: new Date() },
      { where: { userId: recipientId, isRead: false } }
    );
    return res.status(200).json({ message: "Inbox marked as read.", updatedCount: updatedMessages + updatedNotifications });
  } catch (error) {
    console.error("Mark inbox read error:", error);
    return res.status(500).json({ message: "Failed to mark your inbox as read." });
  }
}

module.exports = { getInbox, sendMessage, markMessageRead, markNotificationRead, markAllMessagesRead };
