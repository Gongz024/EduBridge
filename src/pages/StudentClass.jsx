import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  announcementsApi,
  homeworkApi,
  homeworkSubmissionsApi,
  learningMaterialsApi,
  lessonProgressApi,
  lessonsApi,
  studentClassesApi,
} from "../api";
import AnnouncementList from "../components/AnnouncementList";
import { useAuth } from "../context/useAuth";
import { getSafeResourceUrl } from "../utils/resourceUrl";
import "./ClassManagement.css";
import "./LessonManagement.css";

function StudentClass() {
  const { classId } = useParams();
  const { user } = useAuth();
  const [schoolClass, setSchoolClass] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [homeworkRows, setHomeworkRows] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [submissionDrafts, setSubmissionDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [completingLessonId, setCompletingLessonId] = useState(null);
  const [submittingHomeworkId, setSubmittingHomeworkId] = useState(null);

  const loadClass = useCallback(async () => {
    const parsedClassId = Number(classId);
    if (!Number.isSafeInteger(parsedClassId) || parsedClassId < 1) {
      throw new Error("Class not found.");
    }
    const enrollments = await studentClassesApi.list({ classId: parsedClassId });
    const enrollment = enrollments[0];
    if (!enrollment?.schoolClass) {
      throw new Error("This class is not available in your account.");
    }

    const [classLessons, assignments, submissions, classAnnouncements] = await Promise.all([
      lessonsApi.list({ classId: parsedClassId }),
      homeworkApi.list({ classId: parsedClassId }),
      homeworkSubmissionsApi.list({ studentId: user.id }),
      announcementsApi.list({ classId: parsedClassId }),
    ]);
    const rows = await Promise.all(classLessons.map(async (lesson) => {
      const [materials, progress] = await Promise.all([
        learningMaterialsApi.list({ lessonId: lesson.id }),
        lessonProgressApi.list({ lessonId: lesson.id, studentId: user.id }),
      ]);
      return { lesson, materials, progress: progress[0] || null };
    }));
    const classHomework = assignments.map((homework) => ({
      homework,
      submission: submissions.find((submission) => submission.homework?.id === homework.id) || null,
    }));
    return { schoolClass: enrollment.schoolClass, lessons: rows, homework: classHomework, announcements: classAnnouncements };
  }, [classId, user.id]);

  const applyClassData = useCallback((data) => {
    setSchoolClass(data.schoolClass);
    setLessons(data.lessons);
    setHomeworkRows(data.homework);
    setAnnouncements(data.announcements);
    setSubmissionDrafts((current) => ({
      ...Object.fromEntries(data.homework.map(({ homework, submission }) => [
        homework.id,
        submission?.submissionContent || "",
      ])),
      ...current,
    }));
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const data = await loadClass();
      applyClassData(data);
    } catch (requestError) {
      setError(requestError.message || "Unable to load this class.");
    } finally {
      setLoading(false);
    }
  }, [applyClassData, loadClass]);

  useEffect(() => {
    let cancelled = false;
    loadClass()
      .then((data) => {
        if (cancelled) return;
        applyClassData(data);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load this class.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyClassData, loadClass]);

  async function completeLesson(lesson) {
    setError("");
    setSuccess("");
    setCompletingLessonId(lesson.id);
    try {
      await lessonProgressApi.create({
        lesson: { id: lesson.id },
        student: { id: user.id },
      });
      const data = await loadClass();
      applyClassData(data);
      setSuccess(`“${lesson.title}” marked complete.`);
    } catch (requestError) {
      setError(requestError.message || "Unable to save lesson progress.");
    } finally {
      setCompletingLessonId(null);
    }
  }

  async function submitHomework(homework, submission) {
    const content = (submissionDrafts[homework.id] || "").trim();
    setError("");
    setSuccess("");
    if (!content) {
      setError("Enter your work before submitting.");
      return;
    }

    setSubmittingHomeworkId(homework.id);
    try {
      if (submission) {
        await homeworkSubmissionsApi.update(submission.id, { submissionContent: content });
      } else {
        await homeworkSubmissionsApi.create({
          homework: { id: homework.id },
          student: { id: user.id },
          submissionContent: content,
        });
      }
      const data = await loadClass();
      applyClassData(data);
      setSuccess(`Work for "${homework.title}" submitted.`);
    } catch (requestError) {
      setError(requestError.message || "Unable to submit your homework.");
    } finally {
      setSubmittingHomeworkId(null);
    }
  }

  function formatDueDate(value) {
    if (!value) return "No due date";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  return (
    <section className="management-page">
      <Link className="management-back-link" to="/student">← Back to my classes</Link>
      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}
      {loading ? (
        <div className="management-card" role="status">Loading class learning materials…</div>
      ) : error && !schoolClass ? (
        <div className="management-card">
          <button className="management-button management-button-secondary" onClick={refresh} type="button">
            Try again
          </button>
        </div>
      ) : (
        <>
          <header className="management-heading">
            <div>
              <p className="eyebrow">LEARNING</p>
              <h1>{schoolClass?.className}</h1>
              <p className="page-description">
                {[schoolClass?.gradeLevel, schoolClass?.schoolYear].filter(Boolean).join(" · ")}
                {schoolClass?.teacher && ` · Teacher: ${[schoolClass.teacher.firstName, schoolClass.teacher.lastName].filter(Boolean).join(" ")}`}
              </p>
            </div>
          </header>

          <section className="management-card">
            <h2>Announcements</h2>
            <AnnouncementList announcements={announcements} />
          </section>

          {lessons.length === 0 ? (
            <div className="management-card management-empty">
              <h2>No published lessons yet</h2>
              <p>Your teacher’s published lessons will appear here.</p>
            </div>
          ) : (
            <div className="lesson-list">
              {lessons.map(({ lesson, materials, progress }) => {
                const isComplete = progress?.status === "COMPLETED";
                return (
                  <article className="management-card student-lesson-card" key={lesson.id}>
                    <div className="student-lesson-title">
                      <div>
                        <span className="management-card-kicker">PUBLISHED LESSON</span>
                        <h2>{lesson.title}</h2>
                      </div>
                      <span className={`student-lesson-status${isComplete ? " is-complete" : ""}`}>
                        {isComplete ? "Completed" : "New"}
                      </span>
                    </div>
                    {lesson.learningObjective && (
                      <p className="lesson-objective"><strong>Learning objective:</strong> {lesson.learningObjective}</p>
                    )}
                    {lesson.description && <p>{lesson.description}</p>}
                    {lesson.content && (
                      <details className="lesson-content">
                        <summary>Read lesson</summary>
                        <p>{lesson.content}</p>
                      </details>
                    )}
                    {materials.length > 0 && (
                      <div className="student-materials">
                        <h3>Learning materials</h3>
                        <ul>
                          {materials.map((material) => (
                            <li key={material.id}>
                              <span>
                                <strong>{material.materialName}</strong>
                                {material.description && <small className="student-material-description">{material.description}</small>}
                                <small>{material.materialType}</small>
                              </span>
                              {getSafeResourceUrl(material.fileUrl) && (
                                <a href={getSafeResourceUrl(material.fileUrl)} rel="noreferrer" target="_blank">Open resource</a>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {!isComplete && (
                      <button
                        className="management-button"
                        disabled={completingLessonId === lesson.id}
                        onClick={() => completeLesson(lesson)}
                        type="button"
                      >
                        {completingLessonId === lesson.id ? "Saving…" : "Mark as complete"}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <section className="student-homework-section">
            <header className="student-lessons-heading">
              <div>
                <p className="eyebrow">ASSIGNMENTS</p>
                <h2>Homework</h2>
              </div>
              <span className="student-lesson-count">{homeworkRows.length} assigned</span>
            </header>
            {homeworkRows.length === 0 ? (
              <div className="management-card management-empty">
                <h2>No homework assigned</h2>
                <p>Your teacher's published assignments will appear here.</p>
              </div>
            ) : (
              <div className="lesson-list">
                {homeworkRows.map(({ homework, submission }) => {
                  const graded = submission?.status === "GRADED";
                  return (
                    <article className="management-card student-homework-card" key={homework.id}>
                      <div className="student-lesson-title">
                        <div>
                          <span className="management-card-kicker">DUE {formatDueDate(homework.dueDate)}</span>
                          <h3>{homework.title}</h3>
                        </div>
                        <span className={`student-lesson-status${graded ? " is-complete" : ""}`}>
                          {graded ? "Reviewed" : submission ? "Submitted" : "Not submitted"}
                        </span>
                      </div>
                      {homework.description && <p>{homework.description}</p>}
                      {submission?.score != null && (
                        <p className="homework-score"><strong>Score:</strong> {submission.score}</p>
                      )}
                      {submission?.feedback && (
                        <p className="homework-feedback"><strong>Teacher feedback:</strong> {submission.feedback}</p>
                      )}
                      {!graded && (
                        <>
                          <label className="student-homework-response">
                            Your work
                            <textarea
                              onChange={(event) => setSubmissionDrafts((current) => ({
                                ...current,
                                [homework.id]: event.target.value,
                              }))}
                              placeholder="Type your work or paste a link"
                              rows={5}
                              value={submissionDrafts[homework.id] || ""}
                            />
                          </label>
                          <button
                            className="management-button"
                            disabled={submittingHomeworkId === homework.id}
                            onClick={() => submitHomework(homework, submission)}
                            type="button"
                          >
                            {submittingHomeworkId === homework.id
                              ? "Submitting…"
                              : submission ? "Update submission" : "Submit work"}
                          </button>
                        </>
                      )}
                      {graded && submission?.submissionContent && (
                        <details className="lesson-content">
                          <summary>View submitted work</summary>
                          <p>{submission.submissionContent}</p>
                        </details>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

export default StudentClass;
