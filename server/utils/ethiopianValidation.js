const PHONE_SEPARATORS = /[\s()-]/g;
const MOBILE_PHONE_PATTERN = /^(?:0[79]\d{8}|\+251[79]\d{8})$/;
const ETHIOPIAN_CONTACT_PATTERN = /^(?:0[1-9]\d{8}|\+251[1-9]\d{8})$/;
const FAN_PATTERN = /^\d{12}$/;

function compactPhone(value) {
  return String(value ?? "").trim().replace(PHONE_SEPARATORS, "");
}

function normalizeEthiopianMobile(value) {
  const phone = compactPhone(value);
  if (!phone) return "";
  if (!MOBILE_PHONE_PATTERN.test(phone)) return null;
  return phone.startsWith("0") ? `+251${phone.slice(1)}` : phone;
}

function isValidEthiopianMobile(value) {
  const normalized = normalizeEthiopianMobile(value);
  return Boolean(normalized);
}

function normalizeEthiopianContactPhone(value) {
  const phone = compactPhone(value);
  if (!phone) return "";
  if (!ETHIOPIAN_CONTACT_PATTERN.test(phone)) return null;
  return phone.startsWith("0") ? `+251${phone.slice(1)}` : phone;
}

function isValidEthiopianContactPhone(value) {
  return Boolean(normalizeEthiopianContactPhone(value));
}

function normalizeFAN(value) {
  const fan = String(value ?? "").trim();
  return FAN_PATTERN.test(fan) ? fan : null;
}

function isValidFAN(value) {
  return normalizeFAN(value) !== null;
}

module.exports = {
  normalizeEthiopianMobile,
  isValidEthiopianMobile,
  normalizeEthiopianContactPhone,
  isValidEthiopianContactPhone,
  normalizeFAN,
  isValidFAN,
};
