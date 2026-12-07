import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildMonthGrid, groupByDate, initialMonth, longDate, statusLabel, toDateKey } from "../utils/attendanceCalendar";
import "./RecordViews.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUSES = ["PRESENT", "LATE", "EXCUSED", "ABSENT"];

/** A month calendar of a whole class's attendance for the teacher; each day is a button that selects it. */
function ClassAttendanceCalendar({ records, selectedDay, onSelectDay }) {
  const [shownMonth, setShownMonth] = useState(null); // null: open on the latest month with records
  const [todayKey] = useState(() => toDateKey(new Date()));

  const { year, month } = shownMonth ?? initialMonth(records);
  const weeks = buildMonthGrid(year, month);
  const byDate = groupByDate(records);
  const monthLabel = new Date(year, month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  function moveMonth(step) {
    const next = new Date(year, month + step, 1);
    setShownMonth({ year: next.getFullYear(), month: next.getMonth() });
  }

  return (
    <>
      <div className="attendance-calendar-toolbar">
        <div className="attendance-calendar-month">
          <button aria-label="Previous month" className="icon-button" onClick={() => moveMonth(-1)} type="button">
            <ChevronLeft size={18} />
          </button>
          <h2 aria-live="polite">{monthLabel}</h2>
          <button aria-label="Next month" className="icon-button" onClick={() => moveMonth(1)} type="button">
            <ChevronRight size={18} />
          </button>
        </div>
        <p className="attendance-calendar-hint">Select a date to see that day's attendance.</p>
      </div>

      <div className="management-table-wrap">
        <table className="attendance-calendar">
          <thead>
            <tr>{WEEKDAYS.map((day) => <th key={day} scope="col">{day}</th>)}</tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0].key}>
                {week.map((cell) => {
                  const dayRecords = byDate.get(cell.key) || [];
                  const counts = STATUSES
                    .map((status) => [status, dayRecords.filter((record) => record.attendanceStatus === status).length])
                    .filter(([, count]) => count > 0);
                  return (
                    <td
                      className={[
                        "attendance-day",
                        "is-selectable",
                        !cell.inMonth && "is-outside",
                        cell.key === todayKey && "is-today",
                        cell.key === selectedDay && "is-selected",
                      ].filter(Boolean).join(" ")}
                      key={cell.key}
                    >
                      <button
                        aria-label={`${longDate(cell.key)}: ${counts.map(([status, count]) => `${count} ${statusLabel(status).toLowerCase()}`).join(", ") || "no record"}`}
                        aria-pressed={cell.key === selectedDay}
                        className="attendance-day-button"
                        onClick={() => onSelectDay(cell.key)}
                        type="button"
                      >
                        <span className="attendance-day-number">{cell.day}</span>
                        {counts.map(([status, count]) => (
                          <span className={`academic-status status-${status.toLowerCase()}`} key={status}>
                            {count} {statusLabel(status)}
                          </span>
                        ))}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default ClassAttendanceCalendar;
