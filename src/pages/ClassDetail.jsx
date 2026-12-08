import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Check, TrendingUp, X } from "lucide-react";
import { classesApi, enrollmentRequestsApi, parentStudentsApi, studentClassesApi, usersApi } from "../api";
import ClassAttendance from "../components/ClassAttendance";
import ClassGrades from "../components/ClassGrades";
import { getFullName } from "../utils/user";
import "./ClassManagement.css";

const TABS = [
  { id: "students", label: "Students" },
  { id: "attendance", label: "Attendance" },
  { id: "grades", label: "Grades" },
];

function ClassDetail() {
  const { classId: routeClassId } = useParams();
  const classId = Number(routeClassId);
  // the tab lives in the URL so a reload or a shared link opens the same tab
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.some((tab) => tab.id === searchParams.get("tab")) ? searchParams.get("tab") : "students";
  const [schoolClass, setSchoolClass] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [students, setStudents] = useState([]);
  const [parents, setParents] = useState([]);
  // links the server lets this teacher see: only for students in their own classes
  const [parentLinks, setParentLinks] = useState([]);
  const [requests, setRequests] = useState([]);
  const [studentId, setStudentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchClass = useCallback(async () => {
    if (!Number.isSafeInteger(classId) || classId <= 0) {
      throw new Error("This class address is invalid.");
    }

    return Promise.all([
      classesApi.get(classId),
      studentClassesApi.list({ classId }),
      usersApi.list({ role: "STUDENT" }),
      usersApi.list({ role: "PARENT" }),
      parentStudentsApi.list(),
      enrollmentRequestsApi.list({ classId }),
    ]);
  }, [classId]);

  const applyClass = useCallback(([classData, roster, studentAccounts, parentAccounts, links, pendingRequests]) => {
    setRequests(pendingRequests);
    setSchoolClass(classData);
    setEnrollments(roster);
    setStudents(studentAccounts);
    setParents(parentAccounts);
    setParentLinks(links);
  }, []);

  const loadClass = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      applyClass(await fetchClass());
    } catch (requestError) {
      setError(requestError.message || "Unable to load this class.");
    } finally {
      setLoading(false);
    }
  }, [applyClass, fetchClass]);

  useEffect(() => {
    let cancelled = false;
    fetchClass()
      .then((data) => {
        if (!cancelled) applyClass(data);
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
  }, [applyClass, fetchClass]);

  async function enrollStudent(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!studentId) {
      setError("Choose a student to enroll.");
      return;
    }

    setSubmitting(true);
    try {
      await studentClassesApi.create({
        student: { id: Number(studentId) },
        schoolClass: { id: classId },
      });
      setStudentId("");
      setSuccess("Student enrolled.");
      await loadClass();
    } catch (requestError) {
      setError(requestError.message || "Unable to enroll this student.");
    } finally {
      setSubmitting(false);
    }
  }

  async function removeStudent(enrollment) {
    const name = [enrollment.student?.firstName, enrollment.student?.lastName].filter(Boolean).join(" ");
    if (!window.confirm(`Remove ${name || "this student"} from the class?`)) return;

    setError("");
    setSuccess("");
    try {
      await studentClassesApi.remove(enrollment.id);
      setSuccess("Student removed from the class.");
      await loadClass();
    } catch (requestError) {
      setError(requestError.message || "Unable to remove this student.");
    }
  }

  async function answerRequest(request, accept) {
    const name = getFullName(request.student) || "the student";
    setError("");
    setSuccess("");
    try {
      await (accept ? enrollmentRequestsApi.accept(request.id) : enrollmentRequestsApi.reject(request.id));
      setSuccess(accept ? `${name} is now enrolled.` : `Declined ${name}'s request.`);
      await loadClass();
    } catch (requestError) {
      setError(requestError.message || "Unable to answer this request.");
    }
  }

  async function linkParent(student, parentId) {
    if (!parentId) return;
    setError("");
    setSuccess("");
    try {
      await parentStudentsApi.create({ parent: { id: Number(parentId) }, student: { id: student.id } });
      setSuccess(`Parent linked to ${getFullName(student) || "the student"}.`);
      await loadClass();
    } catch (requestError) {
      setError(requestError.message || "Unable to link this parent.");
    }
  }

  async function unlinkParent(link) {
    if (!window.confirm(`Unlink ${getFullName(link.parent) || "this parent"} from ${getFullName(link.student) || "this student"}?`)) return;
    setError("");
    setSuccess("");
    try {
      await parentStudentsApi.remove(link.id);
      setSuccess("Parent unlinked.");
      await loadClass();
    } catch (requestError) {
      setError(requestError.message || "Unable to unlink this parent.");
    }
  }

  const enrolledIds = new Set(enrollments.map((entry) => entry.student?.id));
  const availableStudents = students.filter((student) => !enrolledIds.has(student.id));

  if (loading) {
    return <section className="management-page"><div className="management-card" role="status">Loading class…</div></section>;
  }

  if (error && !schoolClass) {
    return (
      <section className="management-page">
        <Link className="management-back-link" to="/classes">← Back to classes</Link>
        <div className="management-card">
          <p className="management-error" role="alert">{error}</p>
          <button className="management-button management-button-secondary" onClick={loadClass} type="button">
            Try again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="management-page">
      <Link className="management-back-link" to="/classes">← Back to classes</Link>
      <header className="management-heading">
        <div>
          <p className="eyebrow">CLASS</p>
          <h1>{schoolClass?.className}</h1>
          <p className="page-description">
            {[schoolClass?.gradeLevel, schoolClass?.schoolYear].filter(Boolean).join(" · ")}
          </p>
        </div>
      </header>

      <div aria-label="Class sections" className="class-tabs" role="tablist">
        {TABS.map((tab) => (
          <button
            aria-controls={`class-panel-${tab.id}`}
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? "class-tab active" : "class-tab"}
            id={`class-tab-${tab.id}`}
            key={tab.id}
            onClick={() => setSearchParams(tab.id === "students" ? {} : { tab: tab.id }, { replace: true })}
            role="tab"
            type="button"
          >
            {tab.label}
            {tab.id === "students" && requests.length > 0 && (
              <span aria-label={`${requests.length} enrollment request${requests.length === 1 ? "" : "s"}`} className="class-tab-count">
                {requests.length}
              </span>
            )}
          </button>
        ))}
      </div>

      <div aria-labelledby={`class-tab-${activeTab}`} className="class-tab-panel" id={`class-panel-${activeTab}`} role="tabpanel">
        {activeTab === "attendance" && <ClassAttendance classId={classId} />}
        {activeTab === "grades" && <ClassGrades classId={classId} />}
        {activeTab === "students" && renderStudents()}
      </div>
    </section>
  );

  function renderStudents() {
    return (
      <>
      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {requests.length > 0 && (
        <div className="management-card">
          <h2>Enrollment requests ({requests.length})</h2>
          <div className="management-table-wrap">
            <table className="management-table">
              <thead>
                <tr><th>Student</th><th>Email</th><th>Requested</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>{getFullName(request.student) || "Student"}</td>
                    <td>{request.student?.email || "—"}</td>
                    <td>{request.requestedAt ? new Date(request.requestedAt).toLocaleDateString(undefined, { dateStyle: "medium" }) : "—"}</td>
                    <td className="enrollment-request-actions">
                      <button className="management-button" onClick={() => answerRequest(request, true)} type="button">
                        <Check aria-hidden="true" size={14} />
                        Accept
                      </button>
                      <button
                        className="management-button management-button-secondary"
                        onClick={() => answerRequest(request, false)}
                        type="button"
                      >
                        <X aria-hidden="true" size={14} />
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <form className="management-card management-form" onSubmit={enrollStudent}>
        <h2>Enroll a student</h2>
        {availableStudents.length ? (
          <>
            <label>
              Student account
              <select required value={studentId} onChange={(event) => setStudentId(event.target.value)}>
                <option value="">Select a student</option>
                {availableStudents.map((student) => (
                  <option key={student.id} value={student.id}>
                    {[student.firstName, student.lastName].filter(Boolean).join(" ")} — {student.email}
                  </option>
                ))}
              </select>
            </label>
            <button className="management-button" disabled={submitting} type="submit">
              {submitting ? "Enrolling…" : "Enroll student"}
            </button>
          </>
        ) : (
          <p className="management-empty">There are no un-enrolled student accounts available.</p>
        )}
      </form>

      <div className="management-card">
        <h2>Students ({enrollments.length})</h2>
        {enrollments.length === 0 ? (
          <p className="management-empty">No students are enrolled in this class yet.</p>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table">
              <thead>
                <tr><th>Student</th><th>Email</th><th>Enrolled</th><th>Parents</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {enrollments.map((enrollment) => (
                  <tr key={enrollment.id}>
                    <td>{[enrollment.student?.firstName, enrollment.student?.lastName].filter(Boolean).join(" ") || "Student"}</td>
                    <td>{enrollment.student?.email || "—"}</td>
                    <td>{enrollment.enrollmentDate || "—"}</td>
                    <td>
                      <ParentLinks
                        links={parentLinks.filter((link) => link.student?.id === enrollment.student?.id)}
                        onLink={(parentId) => linkParent(enrollment.student, parentId)}
                        onUnlink={unlinkParent}
                        parents={parents}
                        studentName={getFullName(enrollment.student) || "student"}
                      />
                    </td>
                    <td className="class-roster-actions">
                      <Link
                        aria-label={`Progress for ${getFullName(enrollment.student) || "student"}`}
                        className="management-button management-button-secondary class-progress-link"
                        to={`/classes/${classId}/students/${enrollment.student?.id}`}
                      >
                        <TrendingUp aria-hidden="true" size={14} />
                        Progress
                      </Link>
                      <button
                        className="management-text-button"
                        onClick={() => removeStudent(enrollment)}
                        type="button"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
    );
  }
}

function ParentLinks({ links, parents, studentName, onLink, onUnlink }) {
  const linkedIds = new Set(links.map((link) => link.parent?.id));
  const available = parents.filter((parent) => !linkedIds.has(parent.id));

  return (
    <div className="parent-links">
      {links.map((link) => (
        <span className="parent-chip" key={link.id}>
          {getFullName(link.parent) || link.parent?.email}
          <button
            aria-label={`Unlink ${getFullName(link.parent)} from ${studentName}`}
            className="management-text-button"
            onClick={() => onUnlink(link)}
            type="button"
          >
            ×
          </button>
        </span>
      ))}
      {available.length > 0 && (
        <select
          aria-label={`Link a parent to ${studentName}`}
          onChange={(event) => onLink(event.target.value)}
          value=""
        >
          <option value="">+ Link parent</option>
          {available.map((parent) => (
            <option key={parent.id} value={parent.id}>
              {getFullName(parent)} — {parent.email}
            </option>
          ))}
        </select>
      )}
      {links.length === 0 && available.length === 0 && <span>No parent accounts yet</span>}
    </div>
  );
}

export default ClassDetail;
