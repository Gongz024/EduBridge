import { useEffect, useState } from "react";
import { useAuth } from "../context/useAuth";
import { getFullName } from "../utils/user";
import { getSafeResourceUrl } from "../utils/resourceUrl";
import ChildPicker from "../components/ChildPicker";
import AnnouncementList from "../components/AnnouncementList";
import { loadParentMonitoringData, summarizeParentMonitoring } from "../utils/parentMonitoring";
import { useLinkedChildren } from "../utils/useLinkedChildren";
import "./ClassManagement.css";
import "./LessonManagement.css";
import "./HomeworkManagement.css";

function formatDueDate(value) {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function ParentHome() {
  const { user } = useAuth();
  const linked = useLinkedChildren();

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">FAMILY</p>
          <h1>Welcome, {getFullName(user) || "Parent"}!</h1>
          <p className="page-description">
            Monitor enrolled classes, lessons, homework and announcements for your children.
            Attendance and grades have their own pages in the menu.
          </p>
        </div>
      </header>

      <ChildPicker linked={linked}>
        {(link) => <ChildOverview key={link.student.id} link={link} />}
      </ChildPicker>
    </section>
  );
}

function ChildOverview({ link }) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadParentMonitoringData(link.student.id)
      .then((data) => {
        if (!cancelled) setState({ data, error: "", loading: false });
      })
      .catch((requestError) => {
        if (!cancelled) {
          setState({ data: null, error: requestError.message || "Unable to load this child's information.", loading: false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [link.student.id, refreshKey]);

  const { data: currentData, error: monitoringError, loading: monitoringLoading } = state;
  const summary = summarizeParentMonitoring(currentData);

  return (
    <section className="management-card parent-child-card" aria-live="polite">
      <header>
        <div>
          <span className="management-card-kicker">{link.relationshipType || "LINKED CHILD"}</span>
          <h2>{getFullName(link.student) || "Student"}</h2>
          <p>{link.student.email}</p>
        </div>
      </header>

      {monitoringError && (
        <div className="management-message management-error" role="alert">
          <p>{monitoringError}</p>
          <button
            className="management-button management-button-secondary"
            onClick={() => {
              setState({ data: null, error: "", loading: true });
              setRefreshKey((current) => current + 1);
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
  );
}

export default ParentHome;
