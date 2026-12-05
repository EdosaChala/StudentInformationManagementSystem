const AcademicTerm = require("../models/AcademicTerm");

function getTodayISO() {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    now.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function calculateTermStatus(
  term,
  today = getTodayISO()
) {
  if (today < term.startDate) {
    return "UPCOMING";
  }

  if (today > term.endDate) {
    return "COMPLETED";
  }

  return "ACTIVE";
}

function calculateRegistrationStatus(
  term,
  today = getTodayISO()
) {
  if (today < term.registrationStart) {
    return "NOT_OPEN";
  }

  if (today > term.registrationEnd) {
    return "CLOSED";
  }

  return "OPEN";
}

async function refreshTermStatuses() {
  const terms = await AcademicTerm.findAll();

  const today = getTodayISO();

  for (const term of terms) {
    const newTermStatus =
      calculateTermStatus(
        term,
        today
      );

    const newRegistrationStatus =
      calculateRegistrationStatus(
        term,
        today
      );

    if (
      term.termStatus !==
        newTermStatus ||
      term.registrationStatus !==
        newRegistrationStatus
    ) {
      term.termStatus =
        newTermStatus;

      term.registrationStatus =
        newRegistrationStatus;

      await term.save();
    }
  }

  return terms;
}

async function getCurrentAcademicTerm() {
  await refreshTermStatuses();

  return AcademicTerm.findOne({
    where: {
      isCurrent: true,
    },
  });
}

async function isRegistrationOpen() {
  const term =
    await getCurrentAcademicTerm();

  if (!term) {
    return false;
  }

  return (
    term.registrationStatus ===
    "OPEN"
  );
}

module.exports = {
  getTodayISO,
  calculateTermStatus,
  calculateRegistrationStatus,
  refreshTermStatuses,
  getCurrentAcademicTerm,
  isRegistrationOpen,
};