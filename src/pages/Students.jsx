import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { classesApi, studentClassesApi } from "../api";
import { useAuth } from "../context/useAuth";
import "./ClassManagement.css";

function Students() {
  const { user } = useAuth();
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchRoster = useCallback(async () => {
      const classes = await classesApi.list({ teacherId: user.id });
      const enrollments = await Promise.all(
        classes.map((schoolClass) => studentClassesApi.list({ classId: schoolClass.id })),
      );
      const studentsById = new Map();
      enrollments.flat().forEach((enrollment) => {
        const student = enrollment.student;
        if (!student?.id) return;
        const existing = studentsById.get(student.id) || { student, classes: [] };
        existing.classes.push(enrollment.schoolClass);
        studentsById.set(student.id, existing);
      });
      return [...studentsById.values()].sort((a, b) =>
        (a.student.lastName || "").localeCompare(b.student.lastName || ""),
      );
  }, [user.id]);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRoster(await fetchRoster());
    } catch (requestError) {
      setError(requestError.message || "Unable to load your student roster.");
    } finally {
      setLoading(false);
    }
  }, [fetchRoster]);

  useEffect(() => {
    let cancelled = false;
    fetchRoster()
      .then((result) => {
        if (!cancelled) setRoster(result);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load your student roster.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchRoster]);

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">TEACHING</p>
          <h1>Students</h1>
          <p className="page-description">Students enrolled in your classes.</p>
        </div>
        <Link className="management-button" to="/classes">Manage classes</Link>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}

      <div className="management-card">
        {loading ? (
          <p role="status">Loading students…</p>
        ) : error && roster.length === 0 ? (
          <button className="management-button management-button-secondary" onClick={loadRoster} type="button">
            Try again
          </button>
        ) : roster.length === 0 ? (
          <div className="management-empty">
            <h2>No enrolled students</h2>
            <p>Create a class and enroll students to see your roster here.</p>
          </div>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table">
              <thead><tr><th>Student</th><th>Email</th><th>Class(es)</th></tr></thead>
              <tbody>
                {roster.map(({ student, classes }) => (
                  <tr key={student.id}>
                    <td>{[student.firstName, student.lastName].filter(Boolean).join(" ") || "Student"}</td>
                    <td>{student.email || "—"}</td>
                    <td>
                      {classes.map((schoolClass) => (
                        <Link className="management-roster-class" key={schoolClass.id} to={`/classes/${schoolClass.id}`}>
                          {schoolClass.className}
                        </Link>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default Students;
