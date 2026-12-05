const crypto = require("crypto");
const nodemailer = require("nodemailer");
const { Op } = require("sequelize");

const User = require("../models/User");
const PasswordResetCode = require("../models/PasswordResetCode");
const { hashPassword } = require("./authService");
const { isValidGmailEmail } = require("../utils/emailValidation");

const CODE_EXPIRY_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_CODE_ATTEMPTS = 5;

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function hashCode(code) {
  return crypto
    .createHash("sha256")
    .update(String(code))
    .digest("hex");
}

function getMailer() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error(
      "Password reset email service is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM."
    );
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
    auth: { user, pass },
  });
}

async function sendResetCodeEmail(user, code) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const mailer = getMailer();

  await mailer.sendMail({
    from,
    to: user.email,
    subject: "SIMS password reset code",
    text: [
      `Hello ${user.firstName || ""} ${user.lastName || ""}`.trim() + ",",
      "",
      `Your SIMS password reset code is: ${code}`,
      `This code expires in ${CODE_EXPIRY_MINUTES} minutes and can be used only once.`,
      "",
      "If you did not request a password reset, you can ignore this email.",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
        <h2>SIMS password reset</h2>
        <p>Hello ${user.firstName || ""} ${user.lastName || ""},</p>
        <p>Your password reset confirmation code is:</p>
        <p style="font-size: 30px; font-weight: 700; letter-spacing: 8px; color: #1d4ed8;">${code}</p>
        <p>This code expires in ${CODE_EXPIRY_MINUTES} minutes and can be used only once.</p>
        <p>If you did not request a password reset, you can ignore this email.</p>
      </div>
    `,
  });
}

async function requestPasswordReset(email) {
  const normalizedEmail = normalizeEmail(email);

  if (!isValidGmailEmail(normalizedEmail)) {
    throw new Error(
      "Please enter a valid Gmail address ending in @gmail.com."
    );
  }

  const user = await User.findOne({ where: { email: normalizedEmail } });

  // Keep the response generic at the controller level. Do not reveal whether an
  // account exists to unauthenticated callers.
  if (!user) {
    return { accepted: true };
  }

  const latest = await PasswordResetCode.findOne({
    where: {
      userId: user.id,
      createdAt: {
        [Op.gte]: new Date(Date.now() - RESEND_COOLDOWN_SECONDS * 1000),
      },
    },
    order: [["createdAt", "DESC"]],
  });

  if (latest) {
    return { accepted: true, throttled: true };
  }

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");

  await PasswordResetCode.update(
    { consumedAt: new Date() },
    {
      where: {
        userId: user.id,
        consumedAt: null,
      },
    }
  );

  await PasswordResetCode.create({
    userId: user.id,
    codeHash: hashCode(code),
    expiresAt: new Date(Date.now() + CODE_EXPIRY_MINUTES * 60 * 1000),
  });

  try {
    await sendResetCodeEmail(user, code);
  } catch (error) {
    await PasswordResetCode.destroy({
      where: {
        userId: user.id,
        codeHash: hashCode(code),
      },
    });
    throw error;
  }

  return { accepted: true };
}

async function resetPassword({ email, code, newPassword, confirmPassword }) {
  const normalizedEmail = normalizeEmail(email);
  const cleanCode = String(code || "").trim();
  const cleanPassword = String(newPassword || "");

  if (!normalizedEmail || !/^\d{6}$/.test(cleanCode)) {
    throw new Error("Enter the email address and the six-digit confirmation code.");
  }

  if (cleanPassword.length < 8) {
    throw new Error("New password must contain at least 8 characters.");
  }

  if (cleanPassword !== String(confirmPassword || "")) {
    throw new Error("New password and confirmation password do not match.");
  }

  const user = await User.findOne({ where: { email: normalizedEmail } });
  if (!user) {
    throw new Error("The confirmation code is invalid or expired.");
  }

  const resetRequest = await PasswordResetCode.findOne({
    where: {
      userId: user.id,
      consumedAt: null,
      expiresAt: { [Op.gt]: new Date() },
    },
    order: [["createdAt", "DESC"]],
  });

  if (!resetRequest || resetRequest.attempts >= MAX_CODE_ATTEMPTS) {
    throw new Error("The confirmation code is invalid or expired.");
  }

  if (resetRequest.codeHash !== hashCode(cleanCode)) {
    resetRequest.attempts += 1;
    await resetRequest.save();
    throw new Error("The confirmation code is invalid or expired.");
  }

  user.password = await hashPassword(cleanPassword);
  await user.save();

  resetRequest.consumedAt = new Date();
  await resetRequest.save();

  await PasswordResetCode.update(
    { consumedAt: new Date() },
    {
      where: {
        userId: user.id,
        consumedAt: null,
        id: { [Op.ne]: resetRequest.id },
      },
    }
  );

  return { success: true };
}

module.exports = {
  requestPasswordReset,
  resetPassword,
};
