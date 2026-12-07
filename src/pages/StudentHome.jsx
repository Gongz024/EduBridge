import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { enrollmentRequestsApi, studentClassesApi } from "../api";
import JoinClassDialog from "../components/JoinClassDialog";
import { useAuth } from "../context/useAuth";
import { getFullName } from "../utils/user";
import "./ClassManagement.css";

function StudentHome() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requests, setRequests] = useState([]);
  const [joinOpen, setJoinOpen] = useState(false);

  const loadRequests = useCallback(async () => {
    setRequests(await enrollmentRequestsApi.list());
  }, []);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setEnrollments(await studentClassesApi.list({ studentId: user.id }));
    } catch (requestError) {
      setError(requestError.message || "Unable to load your enrolled classes.");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    let cancelled = false;
    enrollmentRequestsApi.list()
      .then((data) => {
        if (!cancelled) setRequests(data);
      })
      .catch(() => {}); // the class list still works without request statuses
    studentClassesApi.list({ studentId: user.id })
      .then((data) => {
        if (!cancelled) setEnrollments(data);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load your enrolled classes.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.id]);

  const pending = requests.filter((request) => request.status === "PENDING");

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">LEARNING</p>
          <h1>Welcome, {getFullName(user) || "Student"}!</h1>
          <p className="page-description">
            Open an enrolled class to read lessons, view homework, and submit your work.
            Attendance and grades have their own pages in the menu.
          </p>
        </div>
        <button className="management-button join-class-button" onClick={() => setJoinOpen(true)} type="button">
          <Plus aria-hidden="true" size={16} />
          Join a class
        </button>
      </header>

      <JoinClassDialog
        enrolledClassIds={new Set(enrollments.map((enrollment) => enrollment.schoolClass?.id))}
        onClose={() => setJoinOpen(false)}
        onRequested={loadRequests}
        open={joinOpen}
        requests={requests}
      />

      {pending.length > 0 && (
        <div className="management-card pending-requests">
          <h2>Waiting for approval</h2>
          <ul>
            {pending.map((request) => (
              <li key={request.id}>
                <strong>{request.schoolClass?.className}</strong>
                <span>{getFullName(request.schoolClass?.teacher) || "Teacher"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && <p className="management-message management-error" role="alert">{error}</p>}

      {loading ? (
        <div className="management-card" role="status">Loading your classes…</div>
      ) : error && enrollments.length === 0 ? (
        <div className="management-card">
          <button className="management-button management-button-secondary" onClick={loadClasses} type="button">
            Try again
          </button>
        </div>
      ) : enrollments.length === 0 ? (
        <div className="management-card management-empty">
          <h2>No classes yet</h2>
          <p>Use “Join a class” to ask a teacher to enroll you. Your classes will appear here.</p>
        </div>
      ) : (
        <div className="management-grid">
          {enrollments.map((enrollment) => {
            const schoolClass = enrollment.schoolClass;
            return (
              <Link
                className="management-card management-class-card student-class-link"
                key={enrollment.id}
                to={`/student/classes/${schoolClass?.id}`}
              >
                <span className="management-card-kicker">ENROLLED CLASS</span>
                <h2>{schoolClass?.className || "Class"}</h2>
                <p>{[schoolClass?.gradeLevel, schoolClass?.schoolYear].filter(Boolean).join(" · ")}</p>
                <span className="management-link-label">
                  Teacher: {[schoolClass?.teacher?.firstName, schoolClass?.teacher?.lastName].filter(Boolean).join(" ") || "—"}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default StudentHome;
