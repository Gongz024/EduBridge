import { useCallback, useEffect, useRef, useState } from "react";
import { attendanceApi, studentClassesApi } from "../api";
import { getFullName } from "../utils/user";
import { groupByDate, longDate, statusLabel } from "../utils/attendanceCalendar";
import ClassAttendanceCalendar from "./ClassAttendanceCalendar";
import "./AcademicRecordHistory.css";

const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LATE", "EXCUSED"];

function localDateValue(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function sortAttendance(records) {
  return [...records].sort((first, second) =>
    (second.attendanceDate || "").localeCompare(first.attendanceDate || "")
      || Number(second.id || 0) - Number(first.id || 0));
}

// The attendance tab of a class page: one day's sheet for the roster plus the class history.
function ClassAttendance({ classId }) {
  const [attendanceDate, setAttendanceDate] = useState(() => localDateValue());
  const [rows, setRows] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedDay, setSelectedDay] = useState(null);
  const sheetRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAttendanceSheet = useCallback(async (date) => {
    const [enrollments, records] = await Promise.all([
      studentClassesApi.list({ classId }),
      attendanceApi.list(),
    ]);
    const enrollmentIds = new Set(enrollments.map((enrollment) => enrollment.id));
    const classHistory = sortAttendance(records.filter((record) =>
      enrollmentIds.has(record.studentClass?.id)));
    const selectedDateRecords = new Map();
    classHistory.forEach((record) => {
      if (record.attendanceDate?.slice(0, 10) === date
          && !selectedDateRecords.has(record.studentClass?.id)) {
        selectedDateRecords.set(record.studentClass.id, record);
      }
    });

    return {
      history: classHistory,
      rows: enrollments.map((enrollment) => {
        const attendance = selectedDateRecords.get(enrollment.id) || null;
        return {
          enrollment,
          attendance,
          attendanceStatus: attendance?.attendanceStatus || "PRESENT",
          remarks: attendance?.remarks || "",
        };
      }),
    };
  }, [classId]);

  useEffect(() => {
    let cancelled = false;
    loadAttendanceSheet(attendanceDate)
      .then((data) => {
        if (cancelled) return;
        setRows(data.rows);
        setHistory(data.history);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load attendance records.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [attendanceDate, loadAttendanceSheet]);

  function updateRow(enrollmentId, field, value) {
    setRows((current) => current.map((row) => row.enrollment.id === enrollmentId
      ? { ...row, [field]: value }
      : row));
    setError("");
    setSuccess("");
  }

  async function saveAttendance() {
    setError("");
    setSuccess("");
    if (!attendanceDate) {
      setError("Choose an attendance date.");
      return;
    }
    const changedRows = rows.filter(({ attendance, attendanceStatus, remarks }) =>
      !attendance
      || attendance.attendanceStatus !== attendanceStatus
      || (attendance.remarks || "") !== remarks.trim());
    if (changedRows.length === 0) {
      setSuccess("There are no attendance changes to save.");
      return;
    }

    setSaving(true);
    try {
      const results = await Promise.allSettled(changedRows.map((row) => {
        const body = {
          studentClass: { id: row.enrollment.id },
          attendanceDate,
          attendanceStatus: row.attendanceStatus,
          remarks: row.remarks.trim() || null,
        };
        return row.attendance
          ? attendanceApi.update(row.attendance.id, body)
          : attendanceApi.create(body);
      }));

      const refreshed = await loadAttendanceSheet(attendanceDate);
      const failedRows = new Map();
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          failedRows.set(changedRows[index].enrollment.id, changedRows[index]);
        }
      });
      // keep what the teacher typed for rows that failed, so it can be retried
      setRows(refreshed.rows.map((row) => {
        const failedRow = failedRows.get(row.enrollment.id);
        return failedRow
          ? { ...row, attendanceStatus: failedRow.attendanceStatus, remarks: failedRow.remarks }
          : row;
      }));
      setHistory(refreshed.history);
      const failedResult = results.find((result) => result.status === "rejected");
      if (failedResult) {
        setError(failedResult.reason?.message || "Some attendance records could not be saved.");
      } else {
        setSuccess("Attendance saved.");
      }
    } catch (requestError) {
      setError(requestError.message || "Attendance could not be refreshed after saving.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      <section className="management-card attendance-sheet" ref={sheetRef}>
        <div className="attendance-sheet-heading">
          <div>
            <h2>Attendance sheet</h2>
            <p>{rows.length} enrolled student{rows.length === 1 ? "" : "s"}</p>
          </div>
          <label className="attendance-date-field">
            Attendance date
            <input
              disabled={saving}
              onChange={(event) => {
                setAttendanceDate(event.target.value);
                setLoading(true);
                setError("");
                setSuccess("");
              }}
              required
              type="date"
              value={attendanceDate}
            />
          </label>
          <button
            className="management-button"
            disabled={saving || loading || rows.length === 0 || !attendanceDate}
            onClick={saveAttendance}
            type="button"
          >
            {saving ? "Saving…" : "Save attendance"}
          </button>
        </div>

        {loading ? (
          <p role="status">Loading the class roster and attendance…</p>
        ) : rows.length === 0 ? (
          <div className="management-empty">
            <h2>No students enrolled</h2>
            <p>Enroll students in this class before taking attendance.</p>
          </div>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table academic-record-table attendance-sheet-table">
              <thead>
                <tr><th>Student</th><th>Status</th><th>Remarks</th></tr>
              </thead>
              <tbody>
                {rows.map(({ enrollment, attendanceStatus, remarks }) => (
                  <tr key={enrollment.id}>
                    <td>{getFullName(enrollment.student) || "Student"}</td>
                    <td>
                      <select
                        aria-label={`Attendance status for ${getFullName(enrollment.student) || "student"}`}
                        onChange={(event) => updateRow(enrollment.id, "attendanceStatus", event.target.value)}
                        value={attendanceStatus}
                      >
                        {ATTENDANCE_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                      </select>
                    </td>
                    <td>
                      <input
                        aria-label={`Remarks for ${getFullName(enrollment.student) || "student"}`}
                        maxLength={255}
                        onChange={(event) => updateRow(enrollment.id, "remarks", event.target.value)}
                        value={remarks}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="management-card attendance-history">
        <h2>Attendance history</h2>
        {loading ? (
          <p role="status">Loading attendance history…</p>
        ) : (
          <ClassAttendanceCalendar onSelectDay={setSelectedDay} records={history} selectedDay={selectedDay} />
        )}
        {!loading && history.length === 0 && (
          <p className="academic-record-empty">No attendance has been recorded for this class.</p>
        )}
      </section>

      {selectedDay && !loading && renderDay(selectedDay)}
    </>
  );

  // Who was marked what on one day; students with no record that day are listed as not recorded.
  function renderDay(day) {
    const dayRecords = groupByDate(history).get(day) || [];
    const recordByEnrollment = new Map(dayRecords.map((record) => [record.studentClass?.id, record]));
    const unlisted = dayRecords.filter((record) => !rows.some((row) => row.enrollment.id === record.studentClass?.id));
    const entries = [
      ...rows.map((row) => ({ key: row.enrollment.id, student: row.enrollment.student, record: recordByEnrollment.get(row.enrollment.id) })),
      ...unlisted.map((record) => ({ key: `r${record.id}`, student: record.studentClass?.student, record })),
    ];

    return (
      <section aria-live="polite" className="management-card attendance-day-detail">
        <div className="attendance-sheet-heading">
          <div>
            <h2>{longDate(day)}</h2>
            <p>
              {dayRecords.length
                ? `${dayRecords.length} of ${entries.length} student${entries.length === 1 ? "" : "s"} recorded`
                : "No attendance was recorded on this day."}
            </p>
          </div>
          <button
            className="management-button management-button-secondary"
            disabled={saving}
            onClick={() => {
              setAttendanceDate(day);
              setLoading(true);
              setError("");
              setSuccess("");
              sheetRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            type="button"
          >
            {dayRecords.length ? "Edit this day" : "Take attendance for this day"}
          </button>
        </div>
        {entries.length > 0 && (
          <div className="management-table-wrap">
            <table className="management-table academic-record-table">
              <thead>
                <tr><th>Student</th><th>Status</th><th>Remarks</th></tr>
              </thead>
              <tbody>
                {entries.map(({ key, student, record }) => (
                  <tr key={key}>
                    <td>{getFullName(student) || "Student"}</td>
                    <td>
                      {record
                        ? <span className={`academic-status status-${record.attendanceStatus?.toLowerCase()}`}>{statusLabel(record.attendanceStatus)}</span>
                        : <span className="academic-record-empty">Not recorded</span>}
                    </td>
                    <td>{record?.remarks || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  }
}

export default ClassAttendance;
