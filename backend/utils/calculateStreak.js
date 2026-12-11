const { getKolkataDateString } = require("./calculateExpiry");

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Add or subtract calendar days from a YYYY-MM-DD string safely in UTC.
 */
function addDaysToDateString(dateStr, days) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const utcMs = Date.UTC(year, month - 1, day) + days * MS_PER_DAY;
  const shifted = new Date(utcMs);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Calculate current streak, longest streak, total visits, and monthly visits
 * from an array of YYYY-MM-DD attendance date strings.
 */
function calculateStreakStats(attendanceDates, referenceDate = new Date()) {
  const todayStr = getKolkataDateString(referenceDate);
  const currentMonthPrefix = todayStr.slice(0, 7);

  const uniqueDatesSet = new Set(
    (attendanceDates || []).filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
  );
  const uniqueDates = Array.from(uniqueDatesSet).sort();

  const todayMarked = uniqueDatesSet.has(todayStr);

  // Current streak: start from today if checked in today, otherwise from yesterday
  let currentStreak = 0;
  let cursor = todayMarked ? todayStr : addDaysToDateString(todayStr, -1);

  while (uniqueDatesSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateString(cursor, -1);
  }

  // Longest streak: scan sorted unique dates for consecutive calendar days
  let longestStreak = 0;
  let runningStreak = 0;

  for (let i = 0; i < uniqueDates.length; i += 1) {
    if (i === 0) {
      runningStreak = 1;
    } else {
      const expectedNext = addDaysToDateString(uniqueDates[i - 1], 1);
      if (uniqueDates[i] === expectedNext) {
        runningStreak += 1;
      } else {
        runningStreak = 1;
      }
    }
    if (runningStreak > longestStreak) {
      longestStreak = runningStreak;
    }
  }

  let visitsThisMonth = 0;
  for (const dateStr of uniqueDates) {
    if (dateStr.startsWith(currentMonthPrefix)) {
      visitsThisMonth += 1;
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalVisits: uniqueDates.length,
    visitsThisMonth,
    todayMarked,
  };
}

module.exports = {
  addDaysToDateString,
  calculateStreakStats,
};
