function pad(value) {
  return String(value).padStart(2, "0");
}

/** "YYYY-MM-DD" in local time (attendance dates are plain dates, so no UTC shift). */
export function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The weeks of a month for a calendar, Sunday first. Each cell is { key, day, inMonth };
 * days from the previous and next month fill the first and last week.
 */
export function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weekCount = Math.ceil((first.getDay() + daysInMonth) / 7);

  return Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7 + weekday);
      return { key: toDateKey(date), day: date.getDate(), inMonth: date.getMonth() === month };
    }),
  );
}

/** Attendance records grouped by their date key. */
export function groupByDate(records) {
  const byDate = new Map();
  records.forEach((record) => {
    const key = record.attendanceDate?.slice(0, 10);
    if (!key) return;
    byDate.set(key, [...(byDate.get(key) || []), record]);
  });
  return byDate;
}

/** The month to open on: the latest month with a record, otherwise the current month. */
export function initialMonth(records, today = new Date()) {
  const latest = records.map((record) => record.attendanceDate?.slice(0, 10)).filter(Boolean).sort().at(-1);
  if (!latest) return { year: today.getFullYear(), month: today.getMonth() };
  const [year, month] = latest.split("-").map(Number);
  return { year, month: month - 1 };
}

export function statusLabel(status) {
  return status ? status.charAt(0) + status.slice(1).toLowerCase() : "Unknown";
}

/** "Monday, March 2, 2026" for a date key. */
export function longDate(key) {
  return new Date(`${key}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}
