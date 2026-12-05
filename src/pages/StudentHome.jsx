import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { attendanceApi, gradesApi, studentClassesApi } from "../api";
import { useAuth } from "../context/useAuth";
import { getFullName } from "../utils/user";
import AcademicRecordHistory from "../components/AcademicRecordHistory";
import "./ClassManagement.css";

function StudentHome() {
  const { user, logout } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [academicRecords, setAcademicRecords] = useState({ attendance: [], grades: [] });
  const [academicLoading, setAcademicLoading] = useState(true);
  const [academicError, setAcademicError] = useState("");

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

  const loadAcademicRecords = useCallback(async () => {
    try {
      const [attendance, grades] = await Promise.all([
        attendanceApi.list(),
        gradesApi.list(),
      ]);
      setAcademicRecords({ attendance, grades });
    } catch (requestError) {
      setAcademicError(requestError.message || "Unable to load your attendance and grades.");
    } finally {
      setAcademicLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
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

  useEffect(() => {
    let cancelled = false;
    Promise.all([attendanceApi.list(), gradesApi.list()])
      .then(([attendance, grades]) => {
        if (!cancelled) setAcademicRecords({ attendance, grades });
      })
      .catch((requestError) => {
        if (!cancelled) {
          setAcademicError(requestError.message || "Unable to load your attendance and grades.");
        }
      })
      .finally(() => {
        if (!cancelled) setAcademicLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">STUDENT WORKSPACE</p>
          <h1>Welcome, {getFullName(user) || "Student"}!</h1>
          <p className="page-description">Open an enrolled class to read lessons, view homework, and submit your work.</p>
        </div>
        <button className="management-button management-button-secondary" onClick={logout} type="button">
          Log out
        </button>
      </header>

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
          <p>When a teacher enrolls you, your class will appear here.</p>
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

      <section className="management-card student-academic-records">
        {academicLoading ? (
          <p role="status">Loading your academic records…</p>
        ) : academicError ? (
          <>
            <p className="management-message management-error" role="alert">{academicError}</p>
            <button
              className="management-button management-button-secondary"
              onClick={() => {
                setAcademicLoading(true);
                setAcademicError("");
                loadAcademicRecords();
              }}
              type="button"
            >
              Try again
            </button>
          </>
        ) : (
          <AcademicRecordHistory
            attendance={academicRecords.attendance}
            grades={academicRecords.grades}
          />
        )}
      </section>
    </main>
  );
}

export default StudentHome;
