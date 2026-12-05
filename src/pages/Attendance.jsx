import { useCallback, useEffect, useState } from "react";
import {
  attendanceApi,
  classesApi,
  studentClassesApi,
} from "../api";
import { useAuth } from "../context/useAuth";
import { getFullName } from "../utils/user";
import "./ClassManagement.css";
import "../components/AcademicRecordHistory.css";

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

function Attendance() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(() => localDateValue());
  const [rows, setRows] = useState([]);
  const [history, setHistory] = useState([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [classesError, setClassesError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAttendanceSheet = useCallback(async (classId, date) => {
    const [enrollments, records] = await Promise.all([
      studentClassesApi.list({ classId: Number(classId) }),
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
  }, []);

  const loadClasses = useCallback(async () => {
    setClassesLoading(true);
    try {
      const result = await classesApi.list({ teacherId: user.id });
      setClasses(result);
      if (result.length > 0) setRecordsLoading(true);
      setSelectedClassId((current) => current || String(result[0]?.id || ""));
      setClassesError("");
    } catch (requestError) {
      setClassesError(requestError.message || "Unable to load your classes.");
    } finally {
      setClassesLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    let cancelled = false;
    classesApi.list({ teacherId: user.id })
      .then((result) => {
        if (cancelled) return;
        setClasses(result);
        if (result.length > 0) setRecordsLoading(true);
        setSelectedClassId((current) => current || String(result[0]?.id || ""));
      })
      .catch((requestError) => {
        if (!cancelled) setClassesError(requestError.message || "Unable to load your classes.");
      })
      .finally(() => {
        if (!cancelled) setClassesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.id]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedClassId) {
      return () => {
        cancelled = true;
      };
    }

    loadAttendanceSheet(selectedClassId, attendanceDate)
      .then((data) => {
        if (cancelled) return;
        setRows(data.rows);
        setHistory(data.history);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load attendance records.");
      })
      .finally(() => {
        if (!cancelled) setRecordsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [attendanceDate, loadAttendanceSheet, selectedClassId]);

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

      const refreshed = await loadAttendanceSheet(selectedClassId, attendanceDate);
      const failedRows = new Map();
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          failedRows.set(changedRows[index].enrollment.id, changedRows[index]);
        }
      });
      setRows(refreshed.rows.map((row) => {
        const failedRow = failedRows.get(row.enrollment.id);
        return failedRow
          ? {
            ...row,
            attendanceStatus: failedRow.attendanceStatus,
            remarks: failedRow.remarks,
          }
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

  const selectedClass = classes.find((schoolClass) => String(schoolClass.id) === selectedClassId);

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">ACADEMIC</p>
          <h1>Attendance</h1>
          <p className="page-description">Record daily attendance and review class history.</p>
        </div>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {classesLoading ? (
        <div className="management-card" role="status">Loading your classes…</div>
      ) : classesError ? (
        <div className="management-card">
          <p className="management-error" role="alert">{classesError}</p>
          <button className="management-button management-button-secondary" onClick={loadClasses} type="button">
            Try again
          </button>
        </div>
      ) : classes.length === 0 ? (
        <div className="management-card management-empty">
          <h2>No classes yet</h2>
          <p>Create a class and enroll students before recording attendance.</p>
        </div>
      ) : (
        <>
          <div className="academic-record-filters attendance-toolbar">
            <label>
              Class
              <select disabled={saving} onChange={(event) => {
                setSelectedClassId(event.target.value);
                setRecordsLoading(true);
                setError("");
                setSuccess("");
              }} value={selectedClassId}>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.className}</option>
                ))}
              </select>
            </label>
            <label>
              Attendance date
              <input
                onChange={(event) => {
                  setAttendanceDate(event.target.value);
                  setRecordsLoading(true);
                  setError("");
                  setSuccess("");
                }}
                disabled={saving}
                required
                type="date"
                value={attendanceDate}
              />
            </label>
            <span className="attendance-class-meta">
              {[selectedClass?.gradeLevel, selectedClass?.schoolYear].filter(Boolean).join(" · ")}
            </span>
          </div>

          <section className="management-card attendance-sheet">
            <div className="attendance-sheet-heading">
              <div>
                <h2>{selectedClass?.className || "Class roster"}</h2>
                <p>{attendanceDate} · {rows.length} enrolled student{rows.length === 1 ? "" : "s"}</p>
              </div>
              <button
                className="management-button"
                disabled={saving || recordsLoading || rows.length === 0 || !attendanceDate}
                onClick={saveAttendance}
                type="button"
              >
                {saving ? "Saving…" : "Save attendance"}
              </button>
            </div>

            {recordsLoading ? (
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
            {recordsLoading ? (
              <p role="status">Loading attendance history…</p>
            ) : history.length === 0 ? (
              <p className="academic-record-empty">No attendance has been recorded for this class.</p>
            ) : (
              <div className="management-table-wrap">
                <table className="management-table academic-record-table">
                  <thead>
                    <tr><th>Date</th><th>Student</th><th>Status</th><th>Remarks</th></tr>
                  </thead>
                  <tbody>
                    {history.map((record) => (
                      <tr key={record.id}>
                        <td>{record.attendanceDate}</td>
                        <td>{getFullName(record.studentClass?.student) || "Student"}</td>
                        <td>{record.attendanceStatus}</td>
                        <td>{record.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

export default Attendance;
