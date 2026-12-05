import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { classesApi } from "../api";
import { useAuth } from "../context/useAuth";
import "./ClassManagement.css";

function Classes() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ className: "", gradeLevel: "", schoolYear: "" });

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setClasses(await classesApi.list({ teacherId: user.id }));
    } catch (requestError) {
      setError(requestError.message || "Unable to load your classes.");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    let cancelled = false;
    classesApi.list({ teacherId: user.id })
      .then((result) => {
        if (!cancelled) setClasses(result);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load your classes.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.id]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function createClass(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const className = form.className.trim();
    const schoolYear = form.schoolYear.trim();
    if (!className || !schoolYear) {
      setError("Class name and school year are required.");
      return;
    }

    setSubmitting(true);
    try {
      await classesApi.create({
        teacher: { id: user.id },
        className,
        gradeLevel: form.gradeLevel.trim() || null,
        schoolYear,
      });
      setForm({ className: "", gradeLevel: "", schoolYear: "" });
      setCreating(false);
      setSuccess("Class created.");
      await loadClasses();
    } catch (requestError) {
      setError(requestError.message || "Unable to create the class.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">TEACHING</p>
          <h1>My Classes</h1>
          <p className="page-description">Create classes, manage rosters, and open class activities.</p>
        </div>
        <button
          className="management-button"
          type="button"
          onClick={() => {
            setError("");
            setSuccess("");
            setCreating((value) => !value);
          }}
        >
          {creating ? "Cancel" : "Create class"}
        </button>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {creating && (
        <form className="management-card management-form" onSubmit={createClass}>
          <h2>New class</h2>
          <label>
            Class name
            <input
              autoComplete="off"
              name="className"
              onChange={updateField}
              placeholder="e.g. Mathematics 4A"
              required
              value={form.className}
            />
          </label>
          <div className="management-form-row">
            <label>
              Grade level <span>(optional)</span>
              <input
                autoComplete="off"
                name="gradeLevel"
                onChange={updateField}
                placeholder="e.g. Grade 4"
                value={form.gradeLevel}
              />
            </label>
            <label>
              School year
              <input
                autoComplete="off"
                name="schoolYear"
                onChange={updateField}
                placeholder="e.g. 2026–2027"
                required
                value={form.schoolYear}
              />
            </label>
          </div>
          <button className="management-button" disabled={submitting} type="submit">
            {submitting ? "Creating…" : "Save class"}
          </button>
        </form>
      )}

      {loading ? (
        <div className="management-card" role="status">Loading classes…</div>
      ) : classes.length === 0 && error ? (
        <div className="management-card">
          <p>Classes could not be loaded.</p>
          <button className="management-button management-button-secondary" onClick={loadClasses} type="button">
            Try again
          </button>
        </div>
      ) : classes.length === 0 ? (
        <div className="management-card management-empty">
          <h2>No classes yet</h2>
          <p>Create your first class to start enrolling students.</p>
        </div>
      ) : (
        <div className="management-grid">
          {classes.map((schoolClass) => (
            <Link
              className="management-card management-class-card"
              key={schoolClass.id}
              to={`/classes/${schoolClass.id}`}
            >
              <span className="management-card-kicker">CLASS</span>
              <h2>{schoolClass.className}</h2>
              <p>{[schoolClass.gradeLevel, schoolClass.schoolYear].filter(Boolean).join(" · ")}</p>
              <span className="management-link-label">Open roster <span aria-hidden="true">→</span></span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

export default Classes;
