import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { announcementsApi, classesApi } from "../api";
import AnnouncementList from "../components/AnnouncementList";
import { useAuth } from "../context/useAuth";
import "./ClassManagement.css";
import "./LessonManagement.css";

const EMPTY_FORM = { title: "", message: "", important: false };

// Every announcement is posted to one of the teacher's own classes; the server enforces the same rule.
function Announcements() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [announcements, setAnnouncements] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAnnouncements = useCallback(async (classId, isCurrent = () => true) => {
    if (!classId) return;
    setLoadingAnnouncements(true);
    try {
      const result = await announcementsApi.list({ classId });
      if (isCurrent()) setAnnouncements(result);
    } catch (requestError) {
      if (isCurrent()) setError(requestError.message || "Unable to load announcements.");
    } finally {
      if (isCurrent()) setLoadingAnnouncements(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    classesApi.list({ teacherId: user.id })
      .then((result) => {
        if (cancelled) return;
        setClasses(result);
        const initialClassId = String(result[0]?.id || "");
        setSelectedClassId(initialClassId);
        loadAnnouncements(initialClassId, () => !cancelled);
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
  }, [loadAnnouncements, user.id]);

  function updateField(event) {
    const { name, type, checked, value } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  async function postAnnouncement(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!selectedClassId) {
      setError("Choose the class this announcement is for.");
      return;
    }
    if (!form.title.trim() || !form.message.trim()) {
      setError("A title and message are required.");
      return;
    }

    setSaving(true);
    try {
      await announcementsApi.create({
        schoolClass: { id: Number(selectedClassId) },
        title: form.title.trim(),
        message: form.message.trim(),
        priority: form.important ? "HIGH" : "NORMAL",
      });
      setForm(EMPTY_FORM);
      setSuccess("Announcement posted to the class.");
      await loadAnnouncements(selectedClassId);
    } catch (requestError) {
      setError(requestError.message || "Unable to post this announcement.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteAnnouncement(announcement) {
    if (!window.confirm(`Delete “${announcement.title}”?`)) return;
    setError("");
    setSuccess("");
    try {
      await announcementsApi.remove(announcement.id);
      setSuccess("Announcement deleted.");
      await loadAnnouncements(selectedClassId);
    } catch (requestError) {
      setError(requestError.message || "Unable to delete this announcement.");
    }
  }

  const selectedClass = classes.find((schoolClass) => String(schoolClass.id) === selectedClassId);

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">ENGAGEMENT</p>
          <h1>Announcements</h1>
          <p className="page-description">Post updates to one class at a time. Its students and their parents will see them.</p>
        </div>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {loadingClasses ? (
        <div className="management-card" role="status">Loading classes…</div>
      ) : classes.length === 0 ? (
        <div className="management-card management-empty">
          <h2>Create a class first</h2>
          <p>Announcements are posted to a class. Create one before posting.</p>
          <Link className="management-button lesson-inline-link" to="/classes">Go to classes</Link>
        </div>
      ) : (
        <>
          <div className="lesson-toolbar management-card">
            <label>
              Class
              <select value={selectedClassId} onChange={(event) => {
                setSelectedClassId(event.target.value);
                setSuccess("");
                loadAnnouncements(event.target.value);
              }}>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.className}</option>
                ))}
              </select>
            </label>
          </div>

          <form className="management-card management-form lesson-form" onSubmit={postAnnouncement}>
            <h2>New announcement for {selectedClass?.className}</h2>
            <label>
              Title
              <input autoComplete="off" maxLength={255} name="title" onChange={updateField} required value={form.title} />
            </label>
            <label>
              Message
              <textarea name="message" onChange={updateField} required rows={4} value={form.message} />
            </label>
            <label className="announcement-important">
              <input checked={form.important} name="important" onChange={updateField} type="checkbox" />
              Mark as important
            </label>
            <div className="lesson-form-actions">
              <button className="management-button" disabled={saving} type="submit">
                {saving ? "Posting…" : "Post announcement"}
              </button>
            </div>
          </form>

          <div className="management-card">
            <h2>Posted to {selectedClass?.className}</h2>
            {loadingAnnouncements ? (
              <p role="status">Loading announcements…</p>
            ) : (
              <AnnouncementList announcements={announcements} onDelete={deleteAnnouncement} />
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default Announcements;
