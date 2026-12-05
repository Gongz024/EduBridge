import { useCallback, useEffect, useState } from "react";
import {
  classesApi,
  homeworkApi,
  homeworkSubmissionsApi,
  studentClassesApi,
} from "../api";
import { useAuth } from "../context/useAuth";
import {
  getLocalDateTimeMinimum,
  MAX_HOMEWORK_INSTRUCTIONS_LENGTH,
  MAX_HOMEWORK_TITLE_LENGTH,
  validateHomeworkForm,
} from "../utils/homeworkValidation";
import "./ClassManagement.css";
import "./HomeworkManagement.css";

const EMPTY_FORM = {
  schoolClassId: "",
  title: "",
  description: "",
  dueDate: "",
};

function formatDueDate(value) {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function Homework() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [selectedHomework, setSelectedHomework] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [roster, setRoster] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [gradingId, setGradingId] = useState(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [loadingReview, setLoadingReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formClock, setFormClock] = useState(() => new Date());
  const [classesError, setClassesError] = useState("");
  const [assignmentError, setAssignmentError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAssignments = useCallback(async (classId) => {
    if (!classId) {
      setAssignments([]);
      return;
    }
    setLoadingAssignments(true);
    setAssignmentError("");
    try {
      setAssignments(await homeworkApi.list({ classId: Number(classId) }));
    } catch (requestError) {
      setAssignmentError(requestError.message || "Unable to load homework for this class.");
    } finally {
      setLoadingAssignments(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    classesApi.list({ teacherId: user.id })
      .then((result) => {
        if (cancelled) return;
        setClasses(result);
        if (result.length) setLoadingAssignments(true);
        setSelectedClassId((current) => current || String(result[0]?.id || ""));
      })
      .catch((requestError) => {
        if (!cancelled) setClassesError(requestError.message || "Unable to load your classes.");
      })
      .finally(() => {
        if (!cancelled) setLoadingClasses(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.id]);

  useEffect(() => {
    if (!selectedClassId) return;
    let cancelled = false;
    homeworkApi.list({ classId: Number(selectedClassId) })
      .then((result) => {
        if (!cancelled) setAssignments(result);
      })
      .catch((requestError) => {
        if (!cancelled) setAssignmentError(requestError.message || "Unable to load homework for this class.");
      })
      .finally(() => {
        if (!cancelled) setLoadingAssignments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedClassId]);

  useEffect(() => {
    if (!formOpen) return undefined;
    const timer = window.setInterval(() => setFormClock(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, [formOpen]);

  async function reloadClasses() {
    setLoadingClasses(true);
    setClassesError("");
    try {
      const result = await classesApi.list({ teacherId: user.id });
      setClasses(result);
      setSelectedClassId((current) => current || String(result[0]?.id || ""));
      if (result.length) setLoadingAssignments(true);
    } catch (requestError) {
      setClassesError(requestError.message || "Unable to load your classes.");
    } finally {
      setLoadingClasses(false);
    }
  }

  function startCreate() {
    setForm({ ...EMPTY_FORM, schoolClassId: selectedClassId });
    setFormClock(new Date());
    setEditingId(null);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function startEdit(homework) {
    setForm({
      schoolClassId: String(homework.schoolClass?.id || selectedClassId),
      title: homework.title || "",
      description: homework.description || "",
      dueDate: homework.dueDate ? homework.dueDate.slice(0, 16) : "",
    });
    setFormClock(new Date());
    setEditingId(homework.id);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFormClock(new Date());
    setError("");
  }

  async function saveHomework(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const validationNow = new Date();
    setFormClock(validationNow);
    const validationErrors = validateHomeworkForm(form, validationNow);
    if (Object.keys(validationErrors).length > 0) return;

    const title = form.title.trim();
    const description = form.description.trim();

    const body = {
      schoolClass: { id: Number(form.schoolClassId) },
      title,
      description,
      dueDate: form.dueDate,
    };

    setSaving(true);
    try {
      if (editingId) {
        await homeworkApi.update(editingId, body);
        setSuccess("Homework updated.");
      } else {
        await homeworkApi.create(body);
        setSuccess("Homework assigned to the class.");
      }
      setSelectedClassId(form.schoolClassId);
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      setSelectedHomework(null);
      setSubmissions([]);
      setRoster([]);
      await loadAssignments(form.schoolClassId);
    } catch (requestError) {
      setError(requestError.message || "Unable to save homework.");
    } finally {
      setSaving(false);
    }
  }

  async function openReview(homework) {
    setSelectedHomework(homework);
    setGradingId(null);
    setError("");
    setSuccess("");
    setReviewError("");
    setLoadingReview(true);
    try {
      const [submissionRows, studentRows] = await Promise.all([
        homeworkSubmissionsApi.list({ homeworkId: homework.id }),
        studentClassesApi.list({ classId: homework.schoolClass.id }),
      ]);
      setSubmissions(submissionRows);
      setRoster(studentRows);
    } catch (requestError) {
      setReviewError(requestError.message || "Unable to load submissions for this homework.");
      setSubmissions([]);
      setRoster([]);
    } finally {
      setLoadingReview(false);
    }
  }

  async function reloadReview() {
    if (selectedHomework) await openReview(selectedHomework);
  }

  async function saveReview(event, submission) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!score.trim() && !feedback.trim()) {
      setError("Enter a score or feedback before saving the review.");
      return;
    }

    setSaving(true);
    try {
      await homeworkSubmissionsApi.update(submission.id, {
        score: score.trim() ? Number(score) : null,
        feedback: feedback.trim() || null,
      });
      setGradingId(null);
      await reloadReview();
      setSuccess("Submission review saved.");
    } catch (requestError) {
      setError(requestError.message || "Unable to save the submission review.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteHomework(homework) {
    const confirmed = window.confirm(
      `Delete "${homework.title}" and permanently delete all student submissions for it?`,
    );
    if (!confirmed) return;

    setError("");
    setSuccess("");
    try {
      await homeworkApi.remove(homework.id);
      if (selectedHomework?.id === homework.id) {
        setSelectedHomework(null);
        setSubmissions([]);
        setRoster([]);
      }
      setSuccess("Homework and its submissions deleted.");
      await loadAssignments(selectedClassId);
    } catch (requestError) {
      setError(requestError.message || "Unable to delete homework.");
    }
  }

  function selectClass(event) {
    const classId = event.target.value;
    setSelectedClassId(classId);
    setLoadingAssignments(Boolean(classId));
    setSelectedHomework(null);
    setSubmissions([]);
    setRoster([]);
    setFormOpen(false);
    setError("");
    setSuccess("");
    setAssignmentError("");
  }

  function startReview(submission) {
    setGradingId(submission.id);
    setScore(submission.score == null ? "" : String(submission.score));
    setFeedback(submission.feedback || "");
    setError("");
    setSuccess("");
  }

  const selectedClass = classes.find((item) => String(item.id) === selectedClassId);
  const formErrors = validateHomeworkForm(form, formClock);
  const formIsValid = Object.keys(formErrors).length === 0;

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">TEACHING</p>
          <h1>Homework &amp; Activities</h1>
          <p className="page-description">
            Assign class work, review student submissions, and provide grades and feedback.
          </p>
        </div>
        <button className="management-button" disabled={!classes.length} onClick={startCreate} type="button">
          Create homework
        </button>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {loadingClasses ? (
        <div className="management-card" role="status">Loading your classes…</div>
      ) : classesError ? (
        <div className="management-card">
          <p className="management-error" role="alert">{classesError}</p>
          <button className="management-button management-button-secondary" onClick={reloadClasses} type="button">
            Try again
          </button>
        </div>
      ) : classes.length === 0 ? (
        <div className="management-card management-empty">
          <h2>No classes yet</h2>
          <p>Create a class before assigning homework.</p>
        </div>
      ) : (
        <>
          <div className="homework-toolbar">
            <label>
              Class
              <select onChange={selectClass} value={selectedClassId}>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.className}</option>
                ))}
              </select>
            </label>
            <span>{selectedClass?.schoolYear || ""}</span>
          </div>

          <p className="homework-status-note">
            Saving assigns the homework immediately. The existing homework contract has no draft status.
          </p>

          {formOpen && (
            <form className="management-card management-form homework-form" noValidate onSubmit={saveHomework}>
              <h2>{editingId ? "Edit homework" : "New homework"}</h2>
              <label>
                Class
                <select
                  aria-describedby={formErrors.schoolClassId ? "homework-class-error" : undefined}
                  aria-invalid={Boolean(formErrors.schoolClassId)}
                  name="schoolClassId"
                  onChange={updateField}
                  required
                  value={form.schoolClassId}
                >
                  <option value="">Select a class</option>
                  {classes.map((schoolClass) => (
                    <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.className}</option>
                  ))}
                </select>
                {formErrors.schoolClassId && (
                  <span className="homework-field-error" id="homework-class-error" role="alert">
                    {formErrors.schoolClassId}
                  </span>
                )}
              </label>
              <label>
                Title
                <input
                  aria-describedby={formErrors.title ? "homework-title-error" : undefined}
                  aria-invalid={Boolean(formErrors.title)}
                  autoComplete="off"
                  maxLength={MAX_HOMEWORK_TITLE_LENGTH}
                  name="title"
                  onChange={updateField}
                  required
                  value={form.title}
                />
                {formErrors.title && (
                  <span className="homework-field-error" id="homework-title-error" role="alert">
                    {formErrors.title}
                  </span>
                )}
              </label>
              <label>
                Instructions
                <textarea
                  aria-describedby={formErrors.description ? "homework-instructions-error" : undefined}
                  aria-invalid={Boolean(formErrors.description)}
                  maxLength={MAX_HOMEWORK_INSTRUCTIONS_LENGTH}
                  name="description"
                  onChange={updateField}
                  required
                  rows={5}
                  value={form.description}
                />
                {formErrors.description && (
                  <span className="homework-field-error" id="homework-instructions-error" role="alert">
                    {formErrors.description}
                  </span>
                )}
              </label>
              <label>
                Due date and time
                <input
                  aria-describedby={formErrors.dueDate ? "homework-due-date-error" : undefined}
                  aria-invalid={Boolean(formErrors.dueDate)}
                  min={getLocalDateTimeMinimum(formClock)}
                  name="dueDate"
                  onChange={updateField}
                  required
                  type="datetime-local"
                  value={form.dueDate}
                />
                {formErrors.dueDate && (
                  <span className="homework-field-error" id="homework-due-date-error" role="alert">
                    {formErrors.dueDate}
                  </span>
                )}
              </label>
              <div className="homework-actions">
                <button className="management-button" disabled={saving || !formIsValid} type="submit">
                  {saving ? "Saving…" : editingId ? "Save changes" : "Assign homework"}
                </button>
                <button
                  className="management-button management-button-secondary"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {loadingAssignments ? (
            <div className="management-card" role="status">Loading homework…</div>
          ) : assignmentError ? (
            <div className="management-card">
              <p className="management-error" role="alert">{assignmentError}</p>
              <button
                className="management-button management-button-secondary"
                onClick={() => loadAssignments(selectedClassId)}
                type="button"
              >
                Try again
              </button>
            </div>
          ) : assignments.length === 0 ? (
            <div className="management-card management-empty">
              <h2>No homework assigned</h2>
              <p>{selectedClass?.className} has no homework yet. Create an assignment to get started.</p>
            </div>
          ) : (
            <div className="homework-list">
              {assignments.map((homework) => (
                <article className="management-card homework-card" key={homework.id}>
                  <div className="homework-card-heading">
                    <div>
                      <span className="management-card-kicker">{homework.status || "ASSIGNED"}</span>
                      <h2>{homework.title}</h2>
                    </div>
                    <span className="homework-due-date">Due {formatDueDate(homework.dueDate)}</span>
                  </div>
                  <p className="homework-instructions">{homework.description || "No instructions provided."}</p>
                  <div className="homework-actions">
                    <button className="management-button" onClick={() => openReview(homework)} type="button">
                      Review submissions
                    </button>
                    <button
                      className="management-button management-button-secondary"
                      onClick={() => startEdit(homework)}
                      type="button"
                    >
                      Edit
                    </button>
                    <button
                      className="management-text-button"
                      onClick={() => deleteHomework(homework)}
                      type="button"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {selectedHomework && (
            <section className="management-card homework-review">
              <header className="homework-review-heading">
                <div>
                  <span className="management-card-kicker">SUBMISSION REVIEW</span>
                  <h2>{selectedHomework.title}</h2>
                </div>
                <button
                  className="management-button management-button-secondary"
                  onClick={() => {
                    setSelectedHomework(null);
                    setGradingId(null);
                  }}
                  type="button"
                >
                  Close
                </button>
              </header>
              {loadingReview ? (
                <p role="status">Loading student submissions…</p>
              ) : reviewError ? (
                <div>
                  <p className="management-error" role="alert">{reviewError}</p>
                  <button
                    className="management-button management-button-secondary"
                    onClick={() => openReview(selectedHomework)}
                    type="button"
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <p className="homework-review-summary">
                    {submissions.length} of {roster.length} students submitted.
                  </p>
                  {submissions.length === 0 ? (
                    <p className="management-empty">No submissions yet.</p>
                  ) : (
                    <div className="homework-submission-list">
                      {submissions.map((submission) => (
                        <article className="homework-submission" key={submission.id}>
                          <div>
                            <h3>
                              {[submission.student?.firstName, submission.student?.lastName]
                                .filter(Boolean)
                                .join(" ") || "Student"}
                            </h3>
                            <span className="homework-submission-status">
                              {submission.status === "GRADED" ? "Reviewed" : "Submitted"}
                              {submission.score != null && ` · Score ${submission.score}`}
                            </span>
                          </div>
                          <p className="homework-submission-content">
                            {submission.submissionContent || "No written response."}
                          </p>
                          {submission.feedback && (
                            <p className="homework-feedback"><strong>Feedback:</strong> {submission.feedback}</p>
                          )}
                          {gradingId === submission.id ? (
                            <form className="homework-review-form" onSubmit={(event) => saveReview(event, submission)}>
                              <label>
                                Score <span>(optional)</span>
                                <input
                                  max="9999.99"
                                  min="0"
                                  onChange={(event) => setScore(event.target.value)}
                                  step="0.01"
                                  type="number"
                                  value={score}
                                />
                              </label>
                              <label>
                                Feedback <span>(optional)</span>
                                <textarea
                                  onChange={(event) => setFeedback(event.target.value)}
                                  rows={3}
                                  value={feedback}
                                />
                              </label>
                              <div className="homework-actions">
                                <button className="management-button" disabled={saving} type="submit">
                                  {saving ? "Saving…" : "Save review"}
                                </button>
                                <button
                                  className="management-button management-button-secondary"
                                  onClick={() => setGradingId(null)}
                                  type="button"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          ) : (
                            <button
                              className="management-button management-button-secondary"
                              onClick={() => startReview(submission)}
                              type="button"
                            >
                              {submission.status === "GRADED" ? "Edit review" : "Review"}
                            </button>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                  {roster.length > submissions.length && (
                    <div className="homework-missing-list">
                      <h3>Not yet submitted</h3>
                      {roster
                        .filter((enrollment) => !submissions.some(
                          (submission) => submission.student?.id === enrollment.student?.id,
                        ))
                        .map((enrollment) => (
                          <p key={enrollment.id}>
                            {[enrollment.student?.firstName, enrollment.student?.lastName]
                              .filter(Boolean)
                              .join(" ") || "Student"}
                          </p>
                        ))}
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}

export default Homework;
