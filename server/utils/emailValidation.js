const GMAIL_EMAIL_PATTERN = /^[A-Z0-9._%+-]+@gmail\.com$/i;

function normalizeGmailEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function isValidGmailEmail(value) {
  return GMAIL_EMAIL_PATTERN.test(normalizeGmailEmail(value));
}

module.exports = {
  GMAIL_EMAIL_PATTERN,
  normalizeGmailEmail,
  isValidGmailEmail,
};
