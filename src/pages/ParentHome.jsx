import { useCallback, useEffect, useState } from "react";
import { parentStudentsApi } from "../api";
import { useAuth } from "../context/useAuth";
import { getFullName } from "../utils/user";
import { getSafeResourceUrl } from "../utils/resourceUrl";
import AcademicRecordHistory from "../components/AcademicRecordHistory";
import AnnouncementList from "../components/AnnouncementList";
import { loadParentMonitoringData, summarizeParentMonitoring } from "../utils/parentMonitoring";
import "./ClassManagement.css";
import "./LessonManagement.css";
import "./HomeworkManagement.css";

function formatDueDate(value) {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function ParentHome() {
  const { user, logout } = useAuth();
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState("");
  const [childrenLoading, setChildrenLoading] = useState(true);
  const [childrenError, setChildrenError] = useState("");
  const [monitoringData, setMonitoringData] = useState(null);
  const [monitoringLoading, setMonitoringLoading] = useState(true);
  const [monitoringError, setMonitoringError] = useState("");
  const [monitoringRefreshKey, setMonitoringRefreshKey] = useState(0);

  const refreshChildren = useCallback(async () => {
    setChildrenLoading(true);
    setChildrenError("");
    setMonitoringData(null);
    setMonitoringLoading(true);
    setMonitoringError("");
    try {
      const links = await parentStudentsApi.list();
      const validLinks = links.filter((link) => link.student?.id != null);
      setChildren(validLinks);
      setSelectedChildId((current) => validLinks.some(
        (link) => String(link.student.id) === current,
      ) ? current : String(validLinks[0]?.student?.id || ""));
      if (validLinks.length === 0) setMonitoringLoading(false);
    } catch (requestError) {
      setChildrenError(requestError.message || "Unable to load linked children.");
      setMonitoringLoading(false);
    } finally {
      setChildrenLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    parentStudentsApi.list()
      .then((links) => {
        if (cancelled) return;
        const validLinks = links.filter((link) => link.student?.id != null);
        setChildren(validLinks);
        setSelectedChildId((current) => validLinks.some(
          (link) => String(link.student.id) === current,
        ) ? current : String(validLinks[0]?.student?.id || ""));
        if (validLinks.length === 0) setMonitoringLoading(false);
      })
      .catch((requestError) => {
        if (cancelled) return;
        setChildrenError(requestError.message || "Unable to load linked children.");
        setMonitoringLoading(false);
      })
      .finally(() => {
        if (!cancelled) setChildrenLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const selectedLink = children.find((link) => String(link.student?.id) === selectedChildId);
    if (!selectedLink) return () => {
      cancelled = true;
    };

    loadParentMonitoringData(selectedLink.student.id)
      .then((data) => {
        if (!cancelled) setMonitoringData(data);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setMonitoringData(null);
          setMonitoringError(requestError.message || "Unable to load this child's information.");
        }
      })
      .finally(() => {
        if (!cancelled) setMonitoringLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [children, monitoringRefreshKey, selectedChildId]);

  const selectedChild = children.find((link) => String(link.student?.id) === selectedChildId);
  const currentData = monitoringData?.studentId === Number(selectedChildId) ? monitoringData : null;
  const summary = summarizeParentMonitoring(currentData);

  function selectChild(event) {
    const nextChildId = event.target.value;
    setSelectedChildId(nextChildId);
    setMonitoringData(null);
    setMonitoringError("");
    setMonitoringLoading(Boolean(nextChildId));
  }

  return (
    <main className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">PARENT WORKSPACE</p>
          <h1>Welcome, {getFullName(user) || "Parent"}!</h1>
          <p className="page-description">
            Monitor enrolled classes, learning progress, attendance, grades, and homework for your children.
          </p>
        </div>
        <button className="management-button management-button-secondary" onClick={logout} type="button">
          Log out
        </button>
      </header>

      {childrenError && <p className="management-message management-error" role="alert">{childrenError}</p>}

      {childrenLoading ? (
        <div className="management-card" role="status">Loading linked children…</div>
      ) : childrenError && children.length === 0 ? (
        <div className="management-card">
          <button className="management-button management-button-secondary" onClick={refreshChildren} type="button">
            Try again
          </button>
        </div>
      ) : children.length === 0 ? (
        <div className="management-card management-empty">
          <h2>No linked children</h2>
          <p>Ask a teacher to associate your account with the student to view their learning.</p>
        </div>
      ) : (
        <>
          <div className="parent-child-selector">
            <label htmlFor="parent-child-select">Select child to monitor</label>
            <select
              id="parent-child-select"
              onChange={selectChild}
              value={selectedChildId}
            >
              {children.map((link) => (
                <option key={link.id} value={link.student.id}>
                  {getFullName(link.student) || link.student.email || "Student"}
                </option>
              ))}
            </select>
          </div>

          <section className="management-card parent-child-card" aria-live="polite">
            <header>
              <div>
                <span className="management-card-kicker">{selectedChild?.relationshipType || "LINKED CHILD"}</span>
                <h2>{getFullName(selectedChild?.student) || "Student"}</h2>
                <p>{selectedChild?.student?.email}</p>
              </div>
            </header>

            {monitoringError && (
              <div className="management-message management-error" role="alert">
                <p>{monitoringError}</p>
                <button
                  className="management-button management-button-secondary"
                  onClick={() => {
                    setMonitoringError("");
                    setMonitoringLoading(true);
                    setMonitoringData(null);
                    setMonitoringRefreshKey((current) => current + 1);
                  }}
                  type="button"
                >
                  Try again
                </button>
              </div>
            )}

            {monitoringLoading ? (
              <p role="status">Loading this child’s information…</p>
            ) : monitoringError ? null : currentData ? (
              <>
                <section className="parent-overview" aria-label="Child academic overview">
                  <h3>Overview</h3>
                  <div className="parent-overview-grid">
                    <article>
                      <strong>{summary.classCount}</strong>
                      <span>Enrolled classes</span>
                    </article>
                    <article>
                      <strong>{summary.attendanceCount}</strong>
                      <span>Attendance records</span>
                      <small>
                        {summary.attendanceCount
                          ? Object.entries(summary.attendanceCounts)
                            .map(([status, count]) => `${status.toLowerCase()}: ${count}`)
                            .join(" · ")
                          : "No attendance recorded"}
                      </small>
                    </article>
                    <article>
                      <strong>{summary.gradeCount}</strong>
                      <span>Grade records</span>
                      <small>
                        {summary.gradeCount
                          ? `${summary.scoredGradeCount} with a score`
                          : "No grades recorded"}
                      </small>
                    </article>
                    <article>
                      <strong>{summary.submittedHomeworkCount} / {summary.homeworkCount}</strong>
                      <span>Homework submitted</span>
                      <small>{summary.reviewedHomeworkCount} reviewed by a teacher</small>
                    </article>
                    <article>
                      <strong>{summary.completedLessonCount} / {summary.lessonCount}</strong>
                      <span>Lessons completed</span>
                      <small>
                        {summary.lessonCount ? "Published lessons in enrolled classes" : "No published lessons"}
                      </small>
                    </article>
                  </div>
                </section>

                <AcademicRecordHistory
                  key={selectedChildId}
                  attendance={currentData.attendance}
                  grades={currentData.grades}
                />

                {currentData.classes.length === 0 ? (
                  <p className="parent-empty-state">This child is not enrolled in a class yet.</p>
                ) : (
                  currentData.classes.map(({ schoolClass, lessons, homework, announcements }) => (
                    <div className="parent-class-section" key={schoolClass?.id}>
                      <h3>{schoolClass?.className || "Class"}</h3>
                      <p className="lesson-date">
                        {[schoolClass?.gradeLevel, schoolClass?.schoolYear].filter(Boolean).join(" · ")}
                      </p>
                      <h4>Announcements</h4>
                      <AnnouncementList announcements={announcements} />
                      {lessons.length === 0 ? (
                        <p className="parent-empty-state">No published lessons yet.</p>
                      ) : (
                        <div className="lesson-list">
                          {lessons.map(({ lesson, materials, progress }) => (
                            <article className="parent-lesson-row" key={lesson.id}>
                              <div>
                                <div className="student-lesson-title">
                                  <h4>{lesson.title}</h4>
                                  <span className={`student-lesson-status${progress?.status === "COMPLETED" ? " is-complete" : ""}`}>
                                    {progress?.status === "COMPLETED" ? "Completed" : "In progress"}
                                  </span>
                                </div>
                                {lesson.learningObjective && <p>{lesson.learningObjective}</p>}
                                {lesson.description && <p>{lesson.description}</p>}
                                {lesson.content && (
                                  <details className="lesson-content">
                                    <summary>Read lesson</summary>
                                    <p>{lesson.content}</p>
                                  </details>
                                )}
                                {materials.length > 0 && (
                                  <ul className="parent-material-list">
                                    {materials.map((material) => (
                                      <li key={material.id}>
                                        <span>
                                          <strong>{material.materialName}</strong>
                                          {material.description && <small>{material.description}</small>}
                                        </span>
                                        {getSafeResourceUrl(material.fileUrl) && (
                                          <a href={getSafeResourceUrl(material.fileUrl)} rel="noreferrer" target="_blank">Open resource</a>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                      <div className="parent-homework-section">
                        <h4>Homework</h4>
                        {homework.length === 0 ? (
                          <p className="parent-empty-state">No homework assigned yet.</p>
                        ) : (
                          <div className="parent-homework-list">
                            {homework.map(({ assignment, submission }) => (
                              <article className="parent-homework-row" key={assignment.id}>
                                <div>
                                  <h5>{assignment.title}</h5>
                                  <p>Due {formatDueDate(assignment.dueDate)}</p>
                                  {assignment.description && <p>{assignment.description}</p>}
                                </div>
                                <span className={`student-lesson-status${submission ? " is-complete" : ""}`}>
                                  {submission?.status === "GRADED"
                                    ? "Reviewed"
                                    : submission ? "Submitted" : "Not submitted"}
                                </span>
                                {submission?.score != null && <p><strong>Score:</strong> {submission.score}</p>}
                                {submission?.feedback && <p><strong>Teacher feedback:</strong> {submission.feedback}</p>}
                              </article>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </>
            ) : (
              <p className="parent-empty-state">No monitoring information is available for this child.</p>
            )}
          </section>
        </>
      )}
    </main>
  );
}

export default ParentHome;
