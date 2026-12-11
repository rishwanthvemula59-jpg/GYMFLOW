const MS_PER_DAY = 24 * 60 * 60 * 1000;
const GYM_TIMEZONE = "Asia/Kolkata";

/**
 * Return a YYYY-MM-DD string in Asia/Kolkata timezone.
 */
function getKolkataDateString(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: GYM_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Return a YYYY-MM-DD HH:mm:ss timestamp string in Asia/Kolkata timezone.
 */
function getKolkataTimestampString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: GYM_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second}`;
}

/**
 * Convert a Date or YYYY-MM-DD string into midnight (00:00:00) in Asia/Kolkata.
 */
function parseKolkataStartOfDay(input = new Date()) {
  let dateStr;
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    dateStr = input.trim();
  } else {
    const parsed = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Invalid start date");
    }
    dateStr = getKolkataDateString(parsed);
  }
  return new Date(`${dateStr}T00:00:00+05:30`);
}

/**
 * Calculate expiry date using an exclusive upper boundary:
 * Expiry Date = Start Date + Plan Duration (in days).
 */
function calculateExpiry(startDate, durationDays) {
  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid start date");
  }
  return new Date(start.getTime() + Number(durationDays) * MS_PER_DAY);
}

/**
 * Dynamically evaluate membership status and remaining days.
 * A membership is valid only when:
 * - Member account is active
 * - Payment status is "Paid"
 * - Current time >= startDate AND current time < expiryDate
 */
function evaluateMembership(membership, memberIsActive = true, now = new Date()) {
  if (!membership) {
    return {
      status: "No membership",
      isValid: false,
      remainingDays: 0,
    };
  }

  const start = new Date(membership.startDate);
  const expiry = new Date(membership.expiryDate);

  let status = "Active";
  if (membership.paymentStatus === "Pending") {
    status = "Pending payment";
  } else if (membership.paymentStatus === "Partial") {
    status = "Partial payment";
  } else if (membership.paymentStatus !== "Paid") {
    status = "Pending payment";
  } else if (now < start) {
    status = "Not started";
  } else if (now >= expiry) {
    status = "Expired";
  }

  const isValid = Boolean(memberIsActive) && status === "Active";
  const remainingDays =
    status === "Active" ? Math.max(0, Math.ceil((expiry.getTime() - now.getTime()) / MS_PER_DAY)) : 0;

  return {
    status,
    isValid,
    remainingDays,
  };
}

module.exports = {
  GYM_TIMEZONE,
  MS_PER_DAY,
  getKolkataDateString,
  getKolkataTimestampString,
  parseKolkataStartOfDay,
  calculateExpiry,
  evaluateMembership,
};
