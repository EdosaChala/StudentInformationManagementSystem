export const GMAIL_EMAIL_PATTERN = /^[A-Z0-9._%+-]+@gmail\.com$/i;

export function isValidGmailEmail(value) {
  return GMAIL_EMAIL_PATTERN.test(String(value || "").trim());
}

export const GMAIL_EMAIL_MESSAGE =
  "Enter a valid Gmail address, for example name@gmail.com.";
