import { useMemo, useState } from "react";
import "./AcademicRecordHistory.css";

function studentName(record) {
  const student = record.studentClass?.student;
  return [student?.firstName, student?.lastName].filter(Boolean).join(" ") || "Student";
}

function className(record) {
  return record.studentClass?.schoolClass?.className || "Class";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function scoreText(grade) {
  if (grade.score == null) return "Not scored";
  return grade.maxScore == null ? String(grade.score) : `${grade.score} / ${grade.maxScore}`;
}

// showAttendance / showGrades: render just one of the two histories (the parent Grades page shows grades only).
function AcademicRecordHistory({ attendance = [], grades = [], showStudent = false, showAttendance = true, showGrades = true }) {
  const [classFilter, setClassFilter] = useState("");
  const [attendanceDate, setAttendanceDate] = useState("");
  const classOptions = useMemo(() => {
    const options = new Map();
    [...attendance, ...grades].forEach((record) => {
      const schoolClass = record.studentClass?.schoolClass;
      if (schoolClass?.id != null) options.set(String(schoolClass.id), schoolClass.className || "Class");
    });
    return [...options.entries()].sort((first, second) => first[1].localeCompare(second[1]));
  }, [attendance, grades]);

  const filterRecords = (records) => records.filter((record) => {
    const recordClassId = String(record.studentClass?.schoolClass?.id || "");
    return (!classFilter || recordClassId === classFilter);
  });

  const visibleAttendance = filterRecords(attendance)
    .filter((record) => !attendanceDate || record.attendanceDate?.slice(0, 10) === attendanceDate)
    .sort((first, second) => (second.attendanceDate || "").localeCompare(first.attendanceDate || ""));
  const visibleGrades = filterRecords(grades)
    .sort((first, second) => (second.gradeDate || "").localeCompare(first.gradeDate || ""));

  return (
    <section className="academic-record-history">
      <div className="academic-record-heading">
        <div>
          <p className="eyebrow">ACADEMIC RECORDS</p>
          <h2>{[showAttendance && "Attendance", showGrades && "Grades"].filter(Boolean).join(" and ")}</h2>
        </div>
        <div className="academic-record-filters">
          <label>
            Class
            <select onChange={(event) => setClassFilter(event.target.value)} value={classFilter}>
              <option value="">All classes</option>
              {classOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {showAttendance && <label>
            Attendance date
            <input onChange={(event) => setAttendanceDate(event.target.value)} type="date" value={attendanceDate} />
          </label>}
        </div>
      </div>

      {showAttendance && <section>
        <h3>Attendance history</h3>
        {visibleAttendance.length === 0 ? (
          <p className="academic-record-empty">No attendance records match these filters.</p>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table academic-record-table">
              <thead>
                <tr>
                  {showStudent && <th>Student</th>}
                  <th>Class</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {visibleAttendance.map((record) => (
                  <tr key={record.id}>
                    {showStudent && <td>{studentName(record)}</td>}
                    <td>{className(record)}</td>
                    <td>{formatDate(record.attendanceDate)}</td>
                    <td><span className={`academic-status status-${record.attendanceStatus?.toLowerCase()}`}>
                      {record.attendanceStatus || "Unknown"}
                    </span></td>
                    <td>{record.remarks || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>}

      {showGrades && <section>
        <h3>Grade history</h3>
        {visibleGrades.length === 0 ? (
          <p className="academic-record-empty">No grade records match this class filter.</p>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table academic-record-table">
              <thead>
                <tr>
                  {showStudent && <th>Student</th>}
                  <th>Class</th>
                  <th>Assessment</th>
                  <th>Date</th>
                  <th>Score</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {visibleGrades.map((grade) => (
                  <tr key={grade.id}>
                    {showStudent && <td>{studentName(grade)}</td>}
                    <td>{className(grade)}</td>
                    <td>{grade.assessmentName}</td>
                    <td>{formatDate(grade.gradeDate)}</td>
                    <td>{scoreText(grade)}</td>
                    <td>{grade.remarks || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>}
    </section>
  );
}

export default AcademicRecordHistory;
