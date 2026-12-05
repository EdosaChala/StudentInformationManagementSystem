function formatRegistrationDate(value) {
  if (!value) return "—";

  const raw = String(value).slice(0, 10);
  const date = new Date(`${raw}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return raw;
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function getRegistrationDates(info = {}) {
  return {
    registrationStart: formatRegistrationDate(info.registrationStart),
    registrationEnd: formatRegistrationDate(info.registrationEnd),
    penaltyStart: formatRegistrationDate(
      info.penaltyRegistrationStart || info.registrationEnd
    ),
    penaltyEnd: formatRegistrationDate(info.penaltyRegistrationEnd),
  };
}

export function getClosedRegistrationMessage(info = {}) {
  const dates = getRegistrationDates(info);

  return {
    regularEnd: `Regular registration ended on ${dates.registrationEnd}.`,
    penaltyPeriod: `Penalty registration was available from ${dates.penaltyStart} through ${dates.penaltyEnd}.`,
    closed: `Registration is now closed because the penalty-registration period ended on ${dates.penaltyEnd}.`,
  };
}

export function getPenaltyRegistrationMessage(info = {}) {
  const dates = getRegistrationDates(info);
  const daysLate = Number(info.daysLate || 0);
  const penaltyAmount = Number(info.penaltyAmount || 0).toLocaleString();
  const penaltyPerDay = Number(info.penaltyPerDay || 100).toLocaleString();

  return {
    title: "Penalty Registration — Fee Required",
    regularEnd: `Regular registration ended on ${dates.registrationEnd}.`,
    penaltyPeriod: `Penalty registration is available from ${dates.penaltyStart} through ${dates.penaltyEnd}.`,
    lateDays: `You are registering ${daysLate} day${daysLate === 1 ? "" : "s"} late.`,
    fee: `Penalty fee: ${penaltyAmount} ETB (${penaltyPerDay} ETB per day).`,
  };
}
