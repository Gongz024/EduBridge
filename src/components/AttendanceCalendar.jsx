import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildMonthGrid, groupByDate, initialMonth, toDateKey } from "../utils/attendanceCalendar";
import { useChildRecords } from "../utils/useLinkedChildren";
import { getFullName } from "../utils/user";
import "./AcademicRecordHistory.css";
import "./RecordViews.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUSES = ["PRESENT", "LATE", "EXCUSED", "ABSENT"];

function statusLabel(status) {
  return status ? status.charAt(0) + status.slice(1).toLowerCase() : "Unknown";
}

/** A month calendar of one student's attendance; used by the parent and student Attendance pages. */
function AttendanceCalendar({ student }) {
  const { records, error, loading, reload } = useChildRecords(student.id);
  const [classFilter, setClassFilter] = useState("");
  const [shownMonth, setShownMonth] = useState(null); // null: open on the latest month with records
  const [todayKey] = useState(() => toDateKey(new Date()));

  if (loading) {
    return <div className="management-card" role="status">Loading attendance…</div>;
  }
  if (error) {
    return (
      <div className="management-card">
        <p className="management-error" role="alert">{error}</p>
        <button className="management-button management-button-secondary" onClick={reload} type="button">
          Try again
        </button>
      </div>
    );
  }

  const classes = new Map(records.attendance
    .map((record) => record.studentClass?.schoolClass)
    .filter((schoolClass) => schoolClass?.id != null)
    .map((schoolClass) => [String(schoolClass.id), schoolClass.className || "Class"]));
  const attendance = records.attendance.filter(
    (record) => !classFilter || String(record.studentClass?.schoolClass?.id) === classFilter,
  );
  const { year, month } = shownMonth ?? initialMonth(attendance);
  const weeks = buildMonthGrid(year, month);
  const byDate = groupByDate(attendance);
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthRecords = attendance.filter((record) => record.attendanceDate?.startsWith(monthPrefix));
  const monthLabel = new Date(year, month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const showClassName = classes.size > 1 && !classFilter;

  function moveMonth(step) {
    const next = new Date(year, month + step, 1);
    setShownMonth({ year: next.getFullYear(), month: next.getMonth() });
  }

  return (
    <section className="management-card parent-records-card" aria-label={`Attendance for ${getFullName(student)}`}>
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
        <div className="academic-record-filters">
          <label>
            Class
            <select onChange={(event) => setClassFilter(event.target.value)} value={classFilter}>
              <option value="">All classes</option>
              {[...classes.entries()].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        </div>
      </div>

      <ul className="attendance-calendar-summary" aria-label={`${monthLabel} totals`}>
        {STATUSES.map((status) => (
          <li key={status}>
            <span className={`academic-status status-${status.toLowerCase()}`}>{statusLabel(status)}</span>
            <strong>{monthRecords.filter((record) => record.attendanceStatus === status).length}</strong>
          </li>
        ))}
      </ul>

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
                  const description = dayRecords
                    .map((record) => `${record.studentClass?.schoolClass?.className || "Class"}: ${statusLabel(record.attendanceStatus)}`)
                    .join(", ");
                  return (
                    <td
                      aria-label={`${new Date(`${cell.key}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}: ${description || "no record"}`}
                      className={[
                        "attendance-day",
                        !cell.inMonth && "is-outside",
                        cell.key === todayKey && "is-today",
                      ].filter(Boolean).join(" ")}
                      key={cell.key}
                    >
                      <span className="attendance-day-number">{cell.day}</span>
                      {dayRecords.map((record) => (
                        <span
                          className={`academic-status status-${record.attendanceStatus?.toLowerCase()}`}
                          key={record.id}
                          title={[record.studentClass?.schoolClass?.className, record.remarks].filter(Boolean).join(" — ")}
                        >
                          {showClassName && `${record.studentClass?.schoolClass?.className || "Class"} · `}
                          {statusLabel(record.attendanceStatus)}
                        </span>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {attendance.length === 0 && (
        <p className="academic-record-empty">No attendance has been recorded yet.</p>
      )}
    </section>
  );
}

export default AttendanceCalendar;
