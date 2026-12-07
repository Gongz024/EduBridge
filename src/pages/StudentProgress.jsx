import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  attendanceApi,
  classesApi,
  familyMissionsApi,
  homeworkApi,
  homeworkSubmissionsApi,
  lessonProgressApi,
  lessonsApi,
  missionParticipationsApi,
  parentStudentsApi,
  studentClassesApi,
} from "../api";
import { statusLabel } from "../utils/attendanceCalendar";
import { getFullName } from "../utils/user";
import "./ClassManagement.css";
import "./LessonManagement.css";
import "../components/AcademicRecordHistory.css";
import "../components/RecordViews.css";

const ATTENDANCE_STATUSES = ["PRESENT", "LATE", "ABSENT", "EXCUSED"];

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function formatStatus(value) {
  if (!value) return "";
  const text = value.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function StatusPill({ done, children }) {
  return <span className={`student-lesson-status${done ? " is-complete" : ""}`}>{children}</span>;
}

async function loadProgress(classId, studentId) {
  const [schoolClass, roster, lessons, lessonProgress, homework, submissions, missions, links, attendance] = await Promise.all([
    classesApi.get(classId),
    studentClassesApi.list({ classId }),
    lessonsApi.list({ classId }),
    lessonProgressApi.list({ studentId }),
    homeworkApi.list({ classId }),
    homeworkSubmissionsApi.list({ studentId }),
    familyMissionsApi.list({ classId }),
    parentStudentsApi.list(),
    attendanceApi.list(),
  ]);

  const enrollment = roster.find((entry) => entry.student?.id === studentId);
  if (!enrollment) throw new Error("This student is not enrolled in this class.");

  const studentLinks = links.filter((link) => link.student?.id === studentId);
  const participations = (await Promise.all(studentLinks.map((link) =>
    missionParticipationsApi.list({ parentStudentId: link.id })))).flat();

  const progressByLesson = new Map(lessonProgress.map((entry) => [entry.lesson?.id, entry]));
  const submissionByHomework = new Map(submissions.map((entry) => [entry.homework?.id, entry]));
  const participationsByMission = new Map();
  participations.forEach((entry) => {
    const list = participationsByMission.get(entry.mission?.id) || [];
    participationsByMission.set(entry.mission?.id, [...list, entry]);
  });

  return {
    schoolClass,
    student: enrollment.student,
    lessons: lessons.map((lesson) => ({ lesson, progress: progressByLesson.get(lesson.id) || null })),
    homework: homework.map((item) => ({ homework: item, submission: submissionByHomework.get(item.id) || null })),
    missions: missions.map((mission) => ({ mission, participations: participationsByMission.get(mission.id) || [] })),
    hasParents: studentLinks.length > 0,
    // only this class's records: the student may be enrolled in other classes too
    attendance: attendance
      .filter((record) => record.studentClass?.id === enrollment.id)
      .sort((a, b) => (b.attendanceDate || "").localeCompare(a.attendanceDate || "")),
  };
}

// Opened from the Progress button beside a student on the class page.
function StudentProgress() {
  const params = useParams();
  const classId = Number(params.classId);
  const studentId = Number(params.studentId);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadProgress(classId, studentId)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load this student's progress.");
      });

    return () => {
      cancelled = true;
    };
  }, [classId, studentId]);

  const backLink = <Link className="management-back-link" to={`/classes/${classId}`}>← Back to class</Link>;

  if (error) {
    return (
      <section className="management-page student-progress-page">
        {backLink}
        <div className="management-card"><p className="management-error" role="alert">{error}</p></div>
      </section>
    );
  }

  if (!data) {
    return <section className="management-page student-progress-page">{backLink}<div className="management-card" role="status">Loading progress…</div></section>;
  }

  const lessonsViewed = data.lessons.filter((entry) => entry.progress).length;
  const homeworkSubmitted = data.homework.filter((entry) => entry.submission).length;
  const missionsCompleted = data.missions.filter((entry) => entry.participations.length > 0).length;

  return (
    <section className="management-page student-progress-page">
      {backLink}
      <header className="management-heading">
        <div>
          <p className="eyebrow">STUDENT PROGRESS</p>
          <h1>{getFullName(data.student) || "Student"}</h1>
          <p className="page-description">
            {data.schoolClass?.className} · {data.student?.email}
          </p>
        </div>
      </header>

      <div className="management-grid progress-summary">
        <div className="management-card">
          <span className="management-card-kicker">LESSONS VIEWED</span>
          <h2>{lessonsViewed} / {data.lessons.length}</h2>
        </div>
        <div className="management-card">
          <span className="management-card-kicker">HOMEWORK SUBMITTED</span>
          <h2>{homeworkSubmitted} / {data.homework.length}</h2>
        </div>
        <div className="management-card">
          <span className="management-card-kicker">FAMILY MISSIONS DONE</span>
          <h2>{missionsCompleted} / {data.missions.length}</h2>
        </div>
      </div>

      <section className="management-card">
        <h2>Attendance</h2>
        <ul className="attendance-calendar-summary progress-attendance-summary" aria-label="Attendance totals">
          {ATTENDANCE_STATUSES.map((status) => (
            <li key={status}>
              <span className={`academic-status status-${status.toLowerCase()}`}>{statusLabel(status)}</span>
              <strong>{data.attendance.filter((record) => record.attendanceStatus === status).length}</strong>
            </li>
          ))}
        </ul>
        {data.attendance.length === 0 ? (
          <p className="management-empty">No attendance has been recorded for this student in this class.</p>
        ) : (
          <details className="progress-attendance-records">
            <summary>Show all {data.attendance.length} records</summary>
            <div className="management-table-wrap">
              <table className="management-table">
                <thead>
                  <tr><th>Date</th><th>Status</th><th>Remarks</th></tr>
                </thead>
                <tbody>
                  {data.attendance.map((record) => (
                    <tr key={record.id}>
                      <td>{formatDate(`${record.attendanceDate}T00:00:00`)}</td>
                      <td>
                        <span className={`academic-status status-${record.attendanceStatus?.toLowerCase()}`}>
                          {statusLabel(record.attendanceStatus)}
                        </span>
                      </td>
                      <td>{record.remarks || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>

      <section className="management-card">
        <h2>Submitted work</h2>
        {data.homework.length === 0 ? (
          <p className="management-empty">No homework has been assigned to this class.</p>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table">
              <thead>
                <tr><th>Homework</th><th>Due</th><th>Status</th><th>Submitted</th><th>Score</th><th>Work</th></tr>
              </thead>
              <tbody>
                {data.homework.map(({ homework, submission }) => (
                  <tr key={homework.id}>
                    <td>{homework.title}</td>
                    <td>{formatDate(homework.dueDate)}</td>
                    <td>
                      <StatusPill done={Boolean(submission)}>
                        {submission ? formatStatus(submission.status) || "Submitted" : "Not submitted"}
                      </StatusPill>
                    </td>
                    <td>{formatDate(submission?.submittedAt)}</td>
                    <td>{submission?.score ?? "—"}</td>
                    <td className="progress-work">
                      {submission?.submissionContent ? (
                        <details>
                          <summary>View work</summary>
                          <p>{submission.submissionContent}</p>
                          {submission.feedback && <p><strong>Feedback:</strong> {submission.feedback}</p>}
                        </details>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="management-card">
        <h2>Lessons</h2>
        {data.lessons.length === 0 ? (
          <p className="management-empty">No lessons have been posted to this class.</p>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table">
              <thead>
                <tr><th>Lesson</th><th>Status</th><th>Completed</th></tr>
              </thead>
              <tbody>
                {data.lessons.map(({ lesson, progress }) => (
                  <tr key={lesson.id}>
                    <td>{lesson.title}</td>
                    <td>
                      <StatusPill done={progress?.status === "COMPLETED"}>
                        {progress ? formatStatus(progress.status) || "Viewed" : "Not viewed"}
                      </StatusPill>
                    </td>
                    <td>{formatDate(progress?.completedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="management-card">
        <h2>Family missions</h2>
        {!data.hasParents && (
          <p className="management-empty">No parent is linked to this student, so family missions can't be completed yet.</p>
        )}
        {data.missions.length === 0 ? (
          <p className="management-empty">No family missions have been created for this class.</p>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table">
              <thead>
                <tr><th>Mission</th><th>Due</th><th>Points</th><th>Status</th><th>Completed</th><th>Parent</th><th>Feedback</th></tr>
              </thead>
              <tbody>
                {data.missions.flatMap(({ mission, participations }) => (participations.length ? participations : [null]).map((entry, index) => (
                  <tr key={`${mission.id}-${entry?.id ?? index}`}>
                    <td>{mission.title}</td>
                    <td>{formatDate(mission.dueDate)}</td>
                    <td>{mission.points ?? 0}</td>
                    <td>
                      <StatusPill done={Boolean(entry)}>
                        {entry ? formatStatus(entry.completionStatus) || "Completed" : "Not completed"}
                      </StatusPill>
                    </td>
                    <td>{formatDate(entry?.completedAt)}</td>
                    <td>{entry ? getFullName(entry.parentStudent?.parent) || "Parent" : "—"}</td>
                    <td>{entry?.teacherFeedback || "—"}</td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

export default StudentProgress;
