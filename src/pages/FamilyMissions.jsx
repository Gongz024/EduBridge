import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  classesApi,
  familyMissionsApi,
  missionParticipationsApi,
  pointTransactionsApi,
  studentClassesApi,
} from "../api";
import { useAuth } from "../context/useAuth";
import { getFullName } from "../utils/user";
import "./ClassManagement.css";
import "./LessonManagement.css";

const EMPTY_FORM = {
  title: "",
  description: "",
  learningObjective: "",
  instructions: "",
  points: "10",
  dueDate: "",
};

// "YYYY-MM-DDTHH:mm:ss" in local time, the format the Android app sends
function localIsoNow() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

function formatDate(value) {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

// Same flow as the Android app: create a mission for a class, then review each family's completion.
function FamilyMissions() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [missions, setMissions] = useState([]);
  const [rosterSize, setRosterSize] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [openMissionId, setOpenMissionId] = useState(null);
  const [participations, setParticipations] = useState([]);
  const [review, setReview] = useState(null); // { participation, feedback, award }
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingMissions, setLoadingMissions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadMissions = useCallback(async (classId, isCurrent = () => true) => {
    if (!classId) return;
    setLoadingMissions(true);
    try {
      const [classMissions, roster] = await Promise.all([
        familyMissionsApi.list({ classId }),
        studentClassesApi.list({ classId }),
      ]);
      if (!isCurrent()) return;
      setMissions(classMissions.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")));
      setRosterSize(roster.length);
    } catch (requestError) {
      if (isCurrent()) setError(requestError.message || "Unable to load family missions.");
    } finally {
      if (isCurrent()) setLoadingMissions(false);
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
        loadMissions(initialClassId, () => !cancelled);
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
  }, [loadMissions, user.id]);

  async function loadParticipations(missionId) {
    const result = await missionParticipationsApi.list({ missionId });
    setParticipations(result.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")));
  }

  async function toggleMission(missionId) {
    setReview(null);
    if (openMissionId === missionId) {
      setOpenMissionId(null);
      return;
    }
    setOpenMissionId(missionId);
    setParticipations([]);
    try {
      await loadParticipations(missionId);
    } catch (requestError) {
      setError(requestError.message || "Unable to load completions.");
    }
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: name === "points" ? value.replace(/\D/g, "") : value }));
  }

  async function createMission(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!form.title.trim()) {
      setError("A mission title is required.");
      return;
    }
    if (!form.dueDate) {
      setError("A due date is required.");
      return;
    }

    setSaving(true);
    try {
      await familyMissionsApi.create({
        schoolClass: { id: Number(selectedClassId) },
        title: form.title.trim(),
        description: form.description.trim() || null,
        learningObjective: form.learningObjective.trim() || null,
        instructions: form.instructions.trim() || null,
        points: Number(form.points) || 0,
        // the Android app sets the same end-of-day time
        dueDate: `${form.dueDate}T23:59:00`,
        createdAt: localIsoNow(),
        status: "ACTIVE",
      });
      setForm(EMPTY_FORM);
      setFormOpen(false);
      setSuccess("Family mission created.");
      await loadMissions(selectedClassId);
    } catch (requestError) {
      setError(requestError.message || "Unable to create this mission.");
    } finally {
      setSaving(false);
    }
  }

  async function saveReview(event, mission) {
    event.preventDefault();
    const { participation, feedback, award } = review;
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      await missionParticipationsApi.update(participation.id, {
        ...participation,
        teacherFeedback: feedback.trim() || "Well done!",
      });
      const studentId = participation.parentStudent?.student?.id;
      if (award && mission.points && studentId) {
        await pointTransactionsApi.create({
          user: { id: studentId },
          mission: { id: mission.id },
          points: mission.points,
          reason: `Family mission: ${mission.title}`,
          earnedAt: localIsoNow(),
        });
      }
      setReview(null);
      setSuccess("Review saved.");
      await loadParticipations(mission.id);
    } catch (requestError) {
      setError(requestError.message || "Unable to save this review.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">ENGAGEMENT</p>
          <h1>Family Missions</h1>
          <p className="page-description">Activities families complete together at home. Review each completion and award points.</p>
        </div>
        <button
          className="management-button"
          disabled={!classes.length}
          onClick={() => setFormOpen(true)}
          type="button"
        >
          New family mission
        </button>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {loadingClasses ? (
        <div className="management-card" role="status">Loading classes…</div>
      ) : classes.length === 0 ? (
        <div className="management-card management-empty">
          <h2>Create a class first</h2>
          <p>Family missions belong to a class. Create one before adding a mission.</p>
          <Link className="management-button lesson-inline-link" to="/classes">Go to classes</Link>
        </div>
      ) : (
        <>
          <div className="lesson-toolbar management-card">
            <label>
              Class
              <select value={selectedClassId} onChange={(event) => {
                setSelectedClassId(event.target.value);
                setOpenMissionId(null);
                setReview(null);
                loadMissions(event.target.value);
              }}>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.className}</option>
                ))}
              </select>
            </label>
          </div>

          {formOpen && (
            <form className="management-card management-form lesson-form" onSubmit={createMission}>
              <h2>New family mission</h2>
              <label>
                Title
                <input autoComplete="off" maxLength={255} name="title" onChange={updateField} placeholder="e.g. Measure your kitchen" required value={form.title} />
              </label>
              <label>
                Description
                <textarea name="description" onChange={updateField} rows={2} value={form.description} />
              </label>
              <label>
                Learning objective
                <input autoComplete="off" name="learningObjective" onChange={updateField} value={form.learningObjective} />
              </label>
              <label>
                Instructions for families
                <textarea name="instructions" onChange={updateField} rows={3} value={form.instructions} />
              </label>
              <label>
                Points
                <input inputMode="numeric" name="points" onChange={updateField} value={form.points} />
              </label>
              <label>
                Due date
                <input min={localIsoNow().slice(0, 10)} name="dueDate" onChange={updateField} required type="date" value={form.dueDate} />
              </label>
              <div className="lesson-form-actions">
                <button className="management-button" disabled={saving} type="submit">
                  {saving ? "Creating…" : "Create mission"}
                </button>
                <button
                  className="management-button management-button-secondary"
                  onClick={() => {
                    setFormOpen(false);
                    setForm(EMPTY_FORM);
                  }}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {loadingMissions ? (
            <div className="management-card" role="status">Loading missions…</div>
          ) : missions.length === 0 ? (
            <div className="management-card management-empty">
              <h2>No missions yet</h2>
              <p>Missions are activities families complete together at home.</p>
            </div>
          ) : (
            <div className="lesson-list">
              {missions.map((mission) => {
                const open = openMissionId === mission.id;
                const families = new Set(participations.map((p) => p.parentStudent?.student?.id).filter(Boolean)).size;
                return (
                  <article className="management-card lesson-card" key={mission.id}>
                    <div className="lesson-card-heading">
                      <div>
                        <span className="management-card-kicker">{mission.points ?? 0} PTS · DUE {formatDate(mission.dueDate).toUpperCase()}</span>
                        <h2>{mission.title}</h2>
                      </div>
                    </div>
                    {mission.description && <p>{mission.description}</p>}
                    {mission.learningObjective && (
                      <p className="lesson-objective"><strong>Objective:</strong> {mission.learningObjective}</p>
                    )}
                    {mission.instructions && (
                      <details className="lesson-content">
                        <summary>Instructions for families</summary>
                        <p>{mission.instructions}</p>
                      </details>
                    )}
                    <div className="lesson-actions">
                      <button
                        aria-expanded={open}
                        className="management-button management-button-secondary"
                        onClick={() => toggleMission(mission.id)}
                        type="button"
                      >
                        {open ? "Hide completions" : "Review completions"}
                      </button>
                    </div>

                    {open && (
                      <div className="mission-review">
                        <p>
                          <strong>Families completed:</strong> {families} of {rosterSize}
                          {rosterSize > 0 && ` (${Math.round((families * 100) / rosterSize)}%)`}
                        </p>
                        {participations.length === 0 ? (
                          <p className="management-empty">No families have completed this yet.</p>
                        ) : (
                          <ul className="announcement-list">
                            {participations.map((participation) => {
                              const reviewed = Boolean(participation.teacherFeedback?.trim());
                              const reviewingThis = review?.participation.id === participation.id;
                              const student = participation.parentStudent?.student;
                              return (
                                <li className="announcement-item" key={participation.id}>
                                  <div className="announcement-heading">
                                    <h3>{getFullName(student) || "Student"}</h3>
                                    <span className={`student-lesson-status${reviewed ? " is-complete" : ""}`}>
                                      {reviewed ? "Reviewed" : "To review"}
                                    </span>
                                  </div>
                                  <small>
                                    With {getFullName(participation.parentStudent?.parent) || "parent"}
                                    {participation.completedAt && ` · ${new Date(participation.completedAt).toLocaleString()}`}
                                  </small>
                                  {reviewed && <p>Your feedback: {participation.teacherFeedback}</p>}
                                  {!reviewed && !reviewingThis && (
                                    <button
                                      className="management-button management-button-secondary"
                                      onClick={() => setReview({ participation, feedback: "", award: true })}
                                      type="button"
                                    >
                                      Review
                                    </button>
                                  )}
                                  {reviewingThis && (
                                    <form className="management-form" onSubmit={(event) => saveReview(event, mission)}>
                                      <label>
                                        Feedback for the family
                                        <textarea
                                          onChange={(event) => setReview({ ...review, feedback: event.target.value })}
                                          rows={3}
                                          value={review.feedback}
                                        />
                                      </label>
                                      <label className="announcement-important">
                                        <input
                                          checked={review.award}
                                          onChange={(event) => setReview({ ...review, award: event.target.checked })}
                                          type="checkbox"
                                        />
                                        Award {mission.points ?? 0} points to {student?.firstName || "the student"}
                                      </label>
                                      <div className="lesson-form-actions">
                                        <button className="management-button" disabled={saving} type="submit">
                                          {saving ? "Saving…" : "Save review"}
                                        </button>
                                        <button
                                          className="management-button management-button-secondary"
                                          onClick={() => setReview(null)}
                                          type="button"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </form>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default FamilyMissions;
