import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { classesApi, learningMaterialsApi, lessonsApi } from "../api";
import { useAuth } from "../context/useAuth";
import { getSafeResourceUrl } from "../utils/resourceUrl";
import "./ClassManagement.css";
import "./LessonManagement.css";

const EMPTY_FORM = { lessonId: "", materialName: "", description: "", materialType: "", fileUrl: "" };

function LearningMaterials() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [classes, setClasses] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [classFilterId, setClassFilterId] = useState(searchParams.get("classId") || "");
  const [lessonFilterId, setLessonFilterId] = useState(searchParams.get("lessonId") || "");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const refreshMaterials = useCallback(async (lessonList, isCurrent = () => true) => {
    if (!lessonList.length) {
      if (isCurrent()) {
        setMaterials([]);
        setLoadingMaterials(false);
      }
      return;
    }
    if (isCurrent()) setLoadingMaterials(true);
    try {
      const lists = await Promise.all(
        lessonList.map((lesson) => learningMaterialsApi.list({ lessonId: lesson.id })),
      );
      if (isCurrent()) setMaterials(lists.flat());
    } catch (requestError) {
      if (isCurrent()) setError(requestError.message || "Unable to load learning materials.");
    } finally {
      if (isCurrent()) setLoadingMaterials(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const classList = await classesApi.list({ teacherId: user.id });
        const lessonLists = await Promise.all(
          classList.map((schoolClass) => lessonsApi.list({ classId: schoolClass.id })),
        );
        if (cancelled) return;
        const allLessons = lessonLists.flat();
        setClasses(classList);
        setLessons(allLessons);
        await refreshMaterials(allLessons, () => !cancelled);
      } catch (requestError) {
        if (!cancelled) setError(requestError.message || "Unable to load your lessons.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshMaterials, user.id]);

  const visibleLessons = useMemo(
    () => lessons.filter((lesson) => !classFilterId || String(lesson.schoolClass?.id) === classFilterId),
    [classFilterId, lessons],
  );
  const visibleMaterials = useMemo(
    () => materials.filter((material) => (
      visibleLessons.some((lesson) => lesson.id === material.lesson?.id)
      && (!lessonFilterId || String(material.lesson?.id) === lessonFilterId)
    )),
    [lessonFilterId, materials, visibleLessons],
  );

  function startCreate() {
    const defaultLessonId = lessonFilterId && visibleLessons.some((lesson) => String(lesson.id) === lessonFilterId)
      ? lessonFilterId
      : String(visibleLessons[0]?.id || "");
    setForm({ ...EMPTY_FORM, lessonId: defaultLessonId });
    setEditingId(null);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function startEdit(material) {
    setForm({
      lessonId: String(material.lesson?.id || ""),
      materialName: material.materialName || "",
      description: material.description || "",
      materialType: material.materialType || "",
      fileUrl: material.fileUrl || "",
    });
    setEditingId(material.id);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveMaterial(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const materialName = form.materialName.trim();
    const description = form.description.trim();
    const materialType = form.materialType.trim();
    if (!form.lessonId || !materialName || !description || !materialType) {
      setError("Choose a lesson and enter a title, description, and type.");
      return;
    }
    const enteredUrl = form.fileUrl.trim();
    const fileUrl = enteredUrl ? getSafeResourceUrl(enteredUrl) : null;
    if (enteredUrl && !fileUrl) {
      setError("Resource URL must be a valid HTTP or HTTPS address.");
      return;
    }

    const body = {
      lesson: { id: Number(form.lessonId) },
      materialName,
      description,
      materialType,
      fileUrl,
    };
    setSaving(true);
    try {
      if (editingId) {
        await learningMaterialsApi.update(editingId, body);
        setSuccess("Learning material updated.");
      } else {
        await learningMaterialsApi.create(body);
        setSuccess("Learning material added.");
      }
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await refreshMaterials(lessons);
    } catch (requestError) {
      setError(requestError.message || "Unable to save the learning material.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteMaterial(material) {
    if (!window.confirm(`Delete “${material.materialName}”?`)) return;
    setError("");
    setSuccess("");
    try {
      await learningMaterialsApi.remove(material.id);
      setMaterials((current) => current.filter((entry) => entry.id !== material.id));
      setSuccess("Learning material deleted.");
    } catch (requestError) {
      setError(requestError.message || "Unable to delete the learning material.");
    }
  }

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">TEACHING</p>
          <h1>Learning Materials</h1>
          <p className="page-description">Attach resource links to your lessons for students to use.</p>
        </div>
        <button className="management-button" disabled={!lessons.length} onClick={startCreate} type="button">
          Add material
        </button>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {formOpen && (
        <form className="management-card management-form lesson-form" onSubmit={saveMaterial}>
          <h2>{editingId ? "Edit material" : "Add learning material"}</h2>
          <label>
            Lesson
            <select name="lessonId" onChange={updateField} required value={form.lessonId}>
              <option value="">Select a lesson</option>
              {lessons.map((lesson) => (
                <option key={lesson.id} value={lesson.id}>
                  {lesson.schoolClass?.className || "Class"} — {lesson.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input autoComplete="off" maxLength={160} name="materialName" onChange={updateField} required value={form.materialName} />
          </label>
          <label>
            Description
            <textarea name="description" onChange={updateField} required rows={3} value={form.description} />
          </label>
          <label>
            Type
            <input
              autoComplete="off"
              name="materialType"
              onChange={updateField}
              placeholder="e.g. Video, Worksheet, Reading"
              required
              value={form.materialType}
            />
          </label>
          <label>
            Resource URL <span className="lesson-optional">(use an https:// or http:// link)</span>
            <input
              autoComplete="url"
              name="fileUrl"
              onChange={updateField}
              placeholder="https://example.com/resource"
              required
              type="url"
              value={form.fileUrl}
            />
          </label>
          <div className="lesson-form-actions">
            <button className="management-button" disabled={saving} type="submit">
              {saving ? "Saving…" : editingId ? "Save changes" : "Add material"}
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

      {loading ? (
        <div className="management-card" role="status">Loading learning materials…</div>
      ) : classes.length === 0 ? (
        <div className="management-card management-empty">
          <h2>Create a class first</h2>
          <p>Learning materials are attached to a lesson in one of your classes.</p>
          <Link className="lesson-inline-link" to="/classes">Go to classes</Link>
        </div>
      ) : lessons.length === 0 ? (
        <div className="management-card management-empty">
          <h2>No lessons yet</h2>
          <p>Create a lesson before adding learning materials.</p>
          <Link className="lesson-inline-link" to="/lessons">Go to lessons</Link>
        </div>
      ) : (
        <>
          <div className="lesson-toolbar management-card lesson-filters">
            <label>
              Class
              <select value={classFilterId} onChange={(event) => {
                setClassFilterId(event.target.value);
                setLessonFilterId("");
              }}>
                <option value="">All classes</option>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.className}</option>
                ))}
              </select>
            </label>
            <label>
              Lesson
              <select value={lessonFilterId} onChange={(event) => setLessonFilterId(event.target.value)}>
                <option value="">All lessons</option>
                {visibleLessons.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>{lesson.title}</option>
                ))}
              </select>
            </label>
          </div>

          {loadingMaterials ? (
            <div className="management-card" role="status">Loading materials…</div>
          ) : visibleMaterials.length === 0 ? (
            <div className="management-card management-empty">
              <h2>No materials for this selection</h2>
              <p>Add a resource link to help students with the selected lesson.</p>
            </div>
          ) : (
            <div className="lesson-list">
              {visibleMaterials.map((material) => (
                <article className="management-card material-card" key={material.id}>
                  <div>
                    <span className="management-card-kicker">{material.materialType}</span>
                    <h2>{material.materialName}</h2>
                    {material.description && <p>{material.description}</p>}
                    <p className="lesson-date">
                      {material.lesson?.schoolClass?.className || "Class"} · {material.lesson?.title || "Lesson"}
                    </p>
                  </div>
                  <div className="lesson-actions">
                    {getSafeResourceUrl(material.fileUrl) && (
                      <a className="lesson-inline-link" href={getSafeResourceUrl(material.fileUrl)} rel="noreferrer" target="_blank">
                        Open resource
                      </a>
                    )}
                    <button className="management-button management-button-secondary" onClick={() => startEdit(material)} type="button">
                      Edit
                    </button>
                    <button className="management-text-button" onClick={() => deleteMaterial(material)} type="button">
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

export default LearningMaterials;
