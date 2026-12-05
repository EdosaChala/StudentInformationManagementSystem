const PHONE_SEPARATORS = /[\s()-]/g;
const MOBILE_PHONE_PATTERN = /^(?:0[79]\d{8}|\+251[79]\d{8})$/;
const ETHIOPIAN_CONTACT_PATTERN = /^(?:0[1-9]\d{8}|\+251[1-9]\d{8})$/;

function compactPhone(value) {
  return String(value ?? "").trim().replace(PHONE_SEPARATORS, "");
}

export function normalizeEthiopianMobile(value) {
  const phone = compactPhone(value);
  if (!phone) return "";
  if (!MOBILE_PHONE_PATTERN.test(phone)) return null;
  return phone.startsWith("0") ? `+251${phone.slice(1)}` : phone;
}

export function isValidEthiopianMobile(value) {
  return normalizeEthiopianMobile(value) !== null && normalizeEthiopianMobile(value) !== "";
}

export function normalizeEthiopianContactPhone(value) {
  const phone = compactPhone(value);
  if (!phone) return "";
  if (!ETHIOPIAN_CONTACT_PATTERN.test(phone)) return null;
  return phone.startsWith("0") ? `+251${phone.slice(1)}` : phone;
}

export function isValidEthiopianContactPhone(value) {
  return normalizeEthiopianContactPhone(value) !== null && normalizeEthiopianContactPhone(value) !== "";
}

export function normalizeFAN(value) {
  const fin = String(value ?? "").trim();
  return /^\d{12}$/.test(fin) ? fin : null;
}

export function isValidFAN(value) {
  return normalizeFAN(value) !== null;
}
