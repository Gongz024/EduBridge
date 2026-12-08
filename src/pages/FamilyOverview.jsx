import { useEffect, useState } from "react";
import {
  announcementsApi,
  attendanceApi,
  familyMissionsApi,
  gradesApi,
  homeworkApi,
  homeworkSubmissionsApi,
  parentStudentsApi,
  pointTransactionsApi,
  studentClassesApi,
  usersApi,
} from "../api";
import { useAuth } from "../context/useAuth";
import { getFullName } from "../utils/user";
import "./Dashboard.css";
import "./FamilyOverview.css";

const byDate = (key, dir = -1) => (a, b) =>
  dir * (a[key] ?? "").localeCompare(b[key] ?? "");

function formatDate(value) {
  if (!value) return "No date";
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Same figures the Android app shows for a child.
async function loadOverview(studentId) {
  const enrollments = await studentClassesApi.list({ studentId });
  const classIds = [...new Set(enrollments.map((e) => e.schoolClass?.id).filter(Boolean))];
  const perClass = (api) => Promise.all(classIds.map((classId) => api.list({ classId }))).then((r) => r.flat());
  const perEnrollment = (api) =>
    Promise.all(enrollments.map((e) => api.list({ studentClassId: e.id }))).then((r) => r.flat());

  const [grades, attendance, homework, announcements, missions, submissions, points] = await Promise.all([
    perEnrollment(gradesApi),
    perEnrollment(attendanceApi),
    perClass(homeworkApi),
    perClass(announcementsApi),
    perClass(familyMissionsApi),
    homeworkSubmissionsApi.list({ studentId }),
    pointTransactionsApi.list({ userId: studentId }),
  ]);

  const percents = grades
    .filter((g) => g.score != null && g.maxScore > 0)
    .map((g) => (g.score / g.maxScore) * 100);
  const submitted = new Set(submissions.map((s) => s.homework?.id));

  return {
    classes: enrollments.map((e) => e.schoolClass).filter(Boolean),
    grades: grades.sort(byDate("gradeDate")),
    attendance: attendance.sort(byDate("attendanceDate")),
    homework: homework
      .sort(byDate("dueDate", 1))
      .map((h) => ({ ...h, submitted: submitted.has(h.id) })),
    announcements: announcements.sort(byDate("createdAt")),
    missions: missions.sort(byDate("dueDate", 1)),
    averageGrade: percents.length ? percents.reduce((a, b) => a + b, 0) / percents.length : null,
    // Present, late and excused all count as attended.
    attendanceRate: attendance.length
      ? (attendance.filter((a) => a.attendanceStatus !== "ABSENT").length * 100) / attendance.length
      : null,
    points: points.reduce((sum, p) => sum + (p.points ?? 0), 0),
  };
}

function LinkChildForm({ parent, onLinked }) {
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState("Parent");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const wanted = email.trim().toLowerCase();
      const students = await usersApi.list({ role: "STUDENT" });
      const student = students.find((s) => s.email?.toLowerCase() === wanted);
      if (!student) throw new Error(`No student account uses ${wanted}. Ask your child to sign up first.`);
      const links = await parentStudentsApi.list({ parentId: parent.id });
      if (links.some((l) => l.student?.id === student.id)) {
        throw new Error(`${getFullName(student)} is already linked to your account.`);
      }
      await parentStudentsApi.create({
        parent: { id: parent.id },
        student: { id: student.id },
        relationshipType: relationship.trim() || "Parent",
      });
      setEmail("");
      onLinked();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="family-card link-child" onSubmit={handleSubmit}>
      <h2>Link a child</h2>
      <p className="family-muted">Use the email your child signed up with.</p>
      <div className="link-child-fields">
        <label>
          <span>Child's email</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          <span>Relationship</span>
          <input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="Mother, Father, Guardian" />
        </label>
        <button type="submit" className="primary-button" disabled={busy}>
          {busy ? "Linking…" : "Link child"}
        </button>
      </div>
      {error && <p className="form-error">{error}</p>}
    </form>
  );
}

function Section({ title, empty, items, render }) {
  return (
    <section className="family-card">
      <h2>{title}</h2>
      {items.length ? <ul className="family-list">{items.map(render)}</ul> : <p className="family-muted">{empty}</p>}
    </section>
  );
}

function FamilyOverview() {
  const { user } = useAuth();
  const isParent = user.role === "PARENT";
  const [children, setChildren] = useState(isParent ? null : [user]);
  const [childId, setChildId] = useState(isParent ? null : user.id);
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!isParent) return undefined;
    let cancelled = false;
    parentStudentsApi
      .list({ parentId: user.id })
      .then((links) => {
        if (cancelled) return;
        const kids = links.map((l) => l.student).filter(Boolean);
        setChildren(kids);
        setChildId((current) => (kids.some((k) => k.id === current) ? current : kids[0]?.id ?? null));
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [isParent, user.id, reload]);

  useEffect(() => {
    if (childId == null) return undefined;
    let cancelled = false;
    setOverview(null);
    loadOverview(childId)
      .then((result) => !cancelled && setOverview(result))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [childId]);

  const child = children?.find((c) => c.id === childId);
  const pct = (value) => (value == null ? "—" : `${Math.round(value)}%`);

  return (
    <div className="family-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{isParent ? "YOUR CHILDREN" : "YOUR SCHOOL WORK"}</p>
          <h1>{isParent ? (child ? `${child.firstName}'s progress` : "Family overview") : `Hi, ${user.firstName}`}</h1>
          <p className="page-description">
            Grades, attendance and homework from {isParent ? "your child's" : "your"} classes.
          </p>
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}

      {isParent && children?.length > 1 && (
        <div className="child-tabs" role="tablist" aria-label="Choose a child">
          {children.map((c) => (
            <button
              type="button"
              role="tab"
              key={c.id}
              aria-selected={c.id === childId}
              className={`child-tab ${c.id === childId ? "active" : ""}`}
              onClick={() => setChildId(c.id)}
            >
              {getFullName(c)}
            </button>
          ))}
        </div>
      )}

      {isParent && children?.length === 0 && (
        <p className="family-card family-muted">No child is linked yet. Link one below to see their progress.</p>
      )}

      {childId != null && (
        <>
          <div className="stat-grid">
            {[
              ["Average grade", overview && pct(overview.averageGrade)],
              ["Attendance", overview && pct(overview.attendanceRate)],
              ["Homework due", overview?.homework.filter((h) => !h.submitted).length],
              ["Points", overview?.points],
            ].map(([label, value]) => (
              <div className="stat-card" key={label}>
                <div className="stat-label">{label}</div>
                <div className="stat-value">{value ?? "—"}</div>
              </div>
            ))}
          </div>

          {overview && (
            <div className="family-grid">
              <Section
                title="Homework"
                empty="No homework assigned."
                items={overview.homework}
                render={(h) => (
                  <li key={h.id}>
                    <div>
                      <strong>{h.title}</strong>
                      <span>{h.schoolClass?.className} · Due {formatDate(h.dueDate)}</span>
                    </div>
                    <span className={`pill ${h.submitted ? "pill-ok" : "pill-warn"}`}>
                      {h.submitted ? "Submitted" : "Not submitted"}
                    </span>
                  </li>
                )}
              />
              <Section
                title="Grades"
                empty="No grades yet."
                items={overview.grades}
                render={(g) => (
                  <li key={g.id}>
                    <div>
                      <strong>{g.assessmentName}</strong>
                      <span>{g.studentClass?.schoolClass?.className} · {formatDate(g.gradeDate)}</span>
                    </div>
                    <span className="family-score">
                      {g.score ?? "—"} / {g.maxScore ?? "—"}
                    </span>
                  </li>
                )}
              />
              <Section
                title="Attendance"
                empty="No attendance recorded."
                items={overview.attendance}
                render={(a) => (
                  <li key={a.id}>
                    <div>
                      <strong>{formatDate(a.attendanceDate)}</strong>
                      <span>{a.studentClass?.schoolClass?.className}{a.remarks ? ` · ${a.remarks}` : ""}</span>
                    </div>
                    <span className={`pill ${a.attendanceStatus === "ABSENT" ? "pill-bad" : "pill-ok"}`}>
                      {a.attendanceStatus?.charAt(0)}{a.attendanceStatus?.slice(1).toLowerCase()}
                    </span>
                  </li>
                )}
              />
              <Section
                title="Family missions"
                empty="No family missions."
                items={overview.missions}
                render={(m) => (
                  <li key={m.id}>
                    <div>
                      <strong>{m.title}</strong>
                      <span>{m.schoolClass?.className} · Due {formatDate(m.dueDate)}</span>
                    </div>
                    <span className="family-score">{m.points ?? 0} pts</span>
                  </li>
                )}
              />
              <Section
                title="Announcements"
                empty="No announcements."
                items={overview.announcements}
                render={(n) => (
                  <li key={n.id} className="family-announcement">
                    <div>
                      <strong>{n.title}</strong>
                      <span>{n.schoolClass?.className} · {formatDate(n.createdAt)}</span>
                      <p>{n.message}</p>
                    </div>
                  </li>
                )}
              />
            </div>
          )}
        </>
      )}

      {isParent && children && <LinkChildForm parent={user} onLinked={() => setReload((n) => n + 1)} />}
    </div>
  );
}

export default FamilyOverview;
