import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { classesApi, lessonsApi } from "../api";
import { useAuth } from "../context/useAuth";
import "./ClassManagement.css";
import "./LessonManagement.css";

const EMPTY_FORM = {
  schoolClassId: "",
  title: "",
  description: "",
  learningObjective: "",
  content: "",
};

function Lessons() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [lessons, setLessons] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadLessons = useCallback(async (classId, isCurrent = () => true) => {
    if (!classId) {
      if (isCurrent()) setLessons([]);
      return;
    }
    if (isCurrent()) {
      setLoadingLessons(true);
      setError("");
    }
    try {
      const result = await lessonsApi.list({ classId });
      if (isCurrent()) setLessons(result);
    } catch (requestError) {
      if (isCurrent()) setError(requestError.message || "Unable to load lessons.");
    } finally {
      if (isCurrent()) setLoadingLessons(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    classesApi.list({ teacherId: user.id })
      .then((result) => {
        if (cancelled) return;
        setClasses(result);
        const initialClassId = String(result[0]?.id || "");
        setSelectedClassId((current) => current || initialClassId);
        if (initialClassId) loadLessons(initialClassId, () => !cancelled);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load your classes.");
      })
      .finally(() => {
        if (!cancelled) setLoadingClasses(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadLessons, user.id]);

  function startCreate() {
    setForm({ ...EMPTY_FORM, schoolClassId: selectedClassId });
    setEditingId(null);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function startEdit(lesson) {
    setForm({
      schoolClassId: String(lesson.schoolClass?.id || selectedClassId),
      title: lesson.title || "",
      description: lesson.description || "",
      learningObjective: lesson.learningObjective || "",
      content: lesson.content || "",
    });
    setEditingId(lesson.id);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveLesson(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const title = form.title.trim();
    if (!form.schoolClassId || !title) {
      setError("Choose a class and enter a lesson title.");
      return;
    }

    const body = {
      schoolClass: { id: Number(form.schoolClassId) },
      title,
      description: form.description.trim() || null,
      learningObjective: form.learningObjective.trim() || null,
      content: form.content.trim() || null,
    };

    setSaving(true);
    try {
      if (editingId) {
        await lessonsApi.update(editingId, body);
        setSuccess("Lesson updated.");
      } else {
        await lessonsApi.create(body);
        setSuccess("Lesson published.");
      }
      setSelectedClassId(form.schoolClassId);
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadLessons(form.schoolClassId);
    } catch (requestError) {
      setError(requestError.message || "Unable to save the lesson.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteLesson(lesson) {
    if (!window.confirm(`Delete “${lesson.title}” and its learning materials and completion records?`)) return;
    setError("");
    setSuccess("");
    try {
      await lessonsApi.remove(lesson.id);
      setLessons((current) => current.filter((entry) => entry.id !== lesson.id));
      setSuccess("Lesson deleted.");
    } catch (requestError) {
      setError(requestError.message || "Unable to delete the lesson.");
    }
  }

  const selectedClass = classes.find((schoolClass) => String(schoolClass.id) === selectedClassId);

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">TEACHING</p>
          <h1>Lessons</h1>
          <p className="page-description">Create and publish lessons for your enrolled students.</p>
        </div>
        <button
          className="management-button"
          disabled={!classes.length}
          onClick={startCreate}
          type="button"
        >
          Create lesson
        </button>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {formOpen && (
        <form className="management-card management-form lesson-form" onSubmit={saveLesson}>
          <h2>{editingId ? "Edit lesson" : "New lesson"}</h2>
          <label>
            Class
            <select name="schoolClassId" onChange={updateField} required value={form.schoolClassId}>
              <option value="">Select a class</option>
              {classes.map((schoolClass) => (
                <option key={schoolClass.id} value={schoolClass.id}>
                  {schoolClass.className}
                </option>
              ))}
            </select>
          </label>
          <label>
            Lesson title
            <input autoComplete="off" maxLength={160} name="title" onChange={updateField} required value={form.title} />
          </label>
          <label>
            Short description
            <textarea name="description" onChange={updateField} rows={2} value={form.description} />
          </label>
          <label>
            Learning objective
            <textarea name="learningObjective" onChange={updateField} rows={2} value={form.learningObjective} />
          </label>
          <label>
            Lesson content
            <textarea name="content" onChange={updateField} rows={6} value={form.content} />
          </label>
          <div className="lesson-form-actions">
            <button className="management-button" disabled={saving} type="submit">
              {saving ? "Saving…" : editingId ? "Save changes" : "Publish lesson"}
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

      {loadingClasses ? (
        <div className="management-card" role="status">Loading classes…</div>
      ) : classes.length === 0 ? (
        <div className="management-card management-empty">
          <h2>Create a class first</h2>
          <p>Lessons belong to a class. Create one before publishing a lesson.</p>
          <Link className="management-button lesson-inline-link" to="/classes">Go to classes</Link>
        </div>
      ) : (
        <>
          <div className="lesson-toolbar management-card">
            <label>
              Class
              <select value={selectedClassId} onChange={(event) => {
                const classId = event.target.value;
                setSelectedClassId(classId);
                loadLessons(classId);
              }}>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.className}</option>
                ))}
              </select>
            </label>
            {selectedClass && (
              <Link className="lesson-inline-link" to={`/materials?classId=${selectedClass.id}`}>
                Manage materials
              </Link>
            )}
          </div>

          {loadingLessons ? (
            <div className="management-card" role="status">Loading lessons…</div>
          ) : lessons.length === 0 ? (
            <div className="management-card management-empty">
              <h2>No lessons in this class yet</h2>
              <p>Publish a lesson to make it available to enrolled students.</p>
            </div>
          ) : (
            <div className="lesson-list">
              {lessons.map((lesson) => (
                <article className="management-card lesson-card" key={lesson.id}>
                  <div className="lesson-card-heading">
                    <div>
                      <span className="management-card-kicker">{lesson.status || "PUBLISHED"}</span>
                      <h2>{lesson.title}</h2>
                      {lesson.publishedAt && (
                        <p className="lesson-date">
                          Published {new Date(lesson.publishedAt).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                  {lesson.description && <p>{lesson.description}</p>}
                  {lesson.learningObjective && (
                    <p className="lesson-objective"><strong>Objective:</strong> {lesson.learningObjective}</p>
                  )}
                  {lesson.content && (
                    <details className="lesson-content">
                      <summary>View lesson content</summary>
                      <p>{lesson.content}</p>
                    </details>
                  )}
                  <div className="lesson-actions">
                    <Link className="lesson-inline-link" to={`/materials?lessonId=${lesson.id}`}>
                      Learning materials
                    </Link>
                    <button className="management-button management-button-secondary" onClick={() => startEdit(lesson)} type="button">
                      Edit
                    </button>
                    <button className="management-text-button" onClick={() => deleteLesson(lesson)} type="button">
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default Lessons;
