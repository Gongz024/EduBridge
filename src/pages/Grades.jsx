import { useCallback, useEffect, useState } from "react";
import {
  classesApi,
  gradesApi,
  studentClassesApi,
} from "../api";
import { useAuth } from "../context/useAuth";
import { getFullName } from "../utils/user";
import { validateGradeForm } from "../utils/gradeValidation";
import "./ClassManagement.css";
import "../components/AcademicRecordHistory.css";

function localDateValue(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function createEmptyForm(studentClassId = "") {
  return {
    studentClassId: String(studentClassId || ""),
    assessmentName: "",
    score: "",
    maxScore: "",
    gradeDate: localDateValue(),
    remarks: "",
  };
}

function displayScore(grade) {
  if (grade.score == null) return "Not scored";
  return grade.maxScore == null ? String(grade.score) : `${grade.score} / ${grade.maxScore}`;
}

function Grades() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [enrollments, setEnrollments] = useState([]);
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(() => createEmptyForm());
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [classesLoading, setClassesLoading] = useState(true);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [classesError, setClassesError] = useState("");
  const [recordsError, setRecordsError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadClasses = useCallback(async () => {
    setClassesLoading(true);
    try {
      const result = await classesApi.list({ teacherId: user.id });
      setClasses(result);
      if (result.length > 0) setRecordsLoading(true);
      setSelectedClassId((current) => current || String(result[0]?.id || ""));
      setClassesError("");
    } catch (requestError) {
      setClassesError(requestError.message || "Unable to load your classes.");
    } finally {
      setClassesLoading(false);
    }
  }, [user.id]);

  const loadClassRecords = useCallback(async (classId) => {
    if (!classId) return { enrollments: [], records: [] };
    const [classEnrollments, allTeacherGrades] = await Promise.all([
      studentClassesApi.list({ classId: Number(classId) }),
      gradesApi.list(),
    ]);
    const enrollmentIds = new Set(classEnrollments.map((enrollment) => enrollment.id));
    const classGrades = allTeacherGrades
      .filter((grade) => enrollmentIds.has(grade.studentClass?.id))
      .sort((first, second) => (second.gradeDate || "").localeCompare(first.gradeDate || ""));
    return { enrollments: classEnrollments, records: classGrades };
  }, []);

  const refreshClassRecords = useCallback(async () => {
    if (!selectedClassId) return;
    setRecordsLoading(true);
    setRecordsError("");
    try {
      const data = await loadClassRecords(selectedClassId);
      setEnrollments(data.enrollments);
      setRecords(data.records);
    } catch (requestError) {
      setRecordsError(requestError.message || "Unable to load grades for this class.");
    } finally {
      setRecordsLoading(false);
    }
  }, [loadClassRecords, selectedClassId]);

  useEffect(() => {
    let cancelled = false;
    classesApi.list({ teacherId: user.id })
      .then((result) => {
        if (cancelled) return;
        setClasses(result);
        if (result.length > 0) setRecordsLoading(true);
        setSelectedClassId((current) => current || String(result[0]?.id || ""));
      })
      .catch((requestError) => {
        if (!cancelled) setClassesError(requestError.message || "Unable to load your classes.");
      })
      .finally(() => {
        if (!cancelled) setClassesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.id]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedClassId) {
      return () => {
        cancelled = true;
      };
    }

    loadClassRecords(selectedClassId)
      .then((data) => {
        if (cancelled) return;
        setEnrollments(data.enrollments);
        setRecords(data.records);
      })
      .catch((requestError) => {
        if (!cancelled) setRecordsError(requestError.message || "Unable to load grades for this class.");
      })
      .finally(() => {
        if (!cancelled) setRecordsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadClassRecords, selectedClassId]);

  function startCreate() {
    setForm(createEmptyForm(enrollments[0]?.id));
    setEditingId(null);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function startEdit(grade) {
    setForm({
      studentClassId: String(grade.studentClass?.id || ""),
      assessmentName: grade.assessmentName || "",
      score: grade.score == null ? "" : String(grade.score),
      maxScore: grade.maxScore == null ? "" : String(grade.maxScore),
      gradeDate: grade.gradeDate || "",
      remarks: grade.remarks || "",
    });
    setEditingId(grade.id);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
  }

  async function saveGrade(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (Object.keys(validateGradeForm(form)).length > 0) return;

    const body = {
      studentClass: { id: Number(form.studentClassId) },
      assessmentName: form.assessmentName.trim(),
      score: form.score.trim() ? Number(form.score) : null,
      maxScore: form.maxScore.trim() ? Number(form.maxScore) : null,
      gradeDate: form.gradeDate,
      remarks: form.remarks.trim() || null,
    };

    setSaving(true);
    try {
      if (editingId) {
        await gradesApi.update(editingId, body);
      } else {
        await gradesApi.create(body);
      }
      setFormOpen(false);
      setEditingId(null);
      setSuccess(editingId ? "Grade updated." : "Grade recorded.");
      try {
        await refreshClassRecords();
      } catch {
        setSuccess("");
        setRecordsError("The grade was saved, but the class list could not be refreshed.");
      }
    } catch (requestError) {
      setError(requestError.message || "Unable to save this grade.");
    } finally {
      setSaving(false);
    }
  }

  const selectedClass = classes.find((schoolClass) => String(schoolClass.id) === selectedClassId);
  const formErrors = validateGradeForm(form);

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">ACADEMIC</p>
          <h1>Grades</h1>
          <p className="page-description">Record assessment results and review grades for your classes.</p>
        </div>
        <button
          className="management-button"
          disabled={!selectedClassId || enrollments.length === 0 || recordsLoading || saving}
          onClick={startCreate}
          type="button"
        >
          Record grade
        </button>
      </header>

      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

      {classesLoading ? (
        <div className="management-card" role="status">Loading your classes…</div>
      ) : classesError ? (
        <div className="management-card">
          <p className="management-error" role="alert">{classesError}</p>
          <button className="management-button management-button-secondary" onClick={loadClasses} type="button">
            Try again
          </button>
        </div>
      ) : classes.length === 0 ? (
        <div className="management-card management-empty">
          <h2>No classes yet</h2>
          <p>Create a class and enroll students before recording grades.</p>
        </div>
      ) : (
        <>
          <div className="academic-record-filters grades-toolbar">
            <label>
              Class
              <select disabled={saving} onChange={(event) => {
                setSelectedClassId(event.target.value);
                setRecordsLoading(true);
                setFormOpen(false);
                setEditingId(null);
                setError("");
                setSuccess("");
              }} value={selectedClassId}>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.className}</option>
                ))}
              </select>
            </label>
            <span className="attendance-class-meta">
              {[selectedClass?.gradeLevel, selectedClass?.schoolYear].filter(Boolean).join(" · ")}
            </span>
          </div>

          {recordsError && (
            <div className="management-card">
              <p className="management-error" role="alert">{recordsError}</p>
              <button
                className="management-button management-button-secondary"
                onClick={refreshClassRecords}
                type="button"
              >
                Try again
              </button>
            </div>
          )}

          {formOpen && (
            <form className="management-card management-form grade-form" noValidate onSubmit={saveGrade}>
              <h2>{editingId ? "Edit grade" : "Record grade"}</h2>
              <label>
                Student
                <select
                  aria-invalid={Boolean(formErrors.studentClassId)}
                  name="studentClassId"
                  onChange={updateField}
                  required
                  value={form.studentClassId}
                >
                  <option value="">Select a student</option>
                  {enrollments.map((enrollment) => (
                    <option key={enrollment.id} value={enrollment.id}>
                      {getFullName(enrollment.student) || "Student"}
                    </option>
                  ))}
                </select>
                {formErrors.studentClassId && <span className="academic-field-error">{formErrors.studentClassId}</span>}
              </label>
              <label>
                Assessment name
                <input
                  aria-invalid={Boolean(formErrors.assessmentName)}
                  autoComplete="off"
                  maxLength={255}
                  name="assessmentName"
                  onChange={updateField}
                  required
                  value={form.assessmentName}
                />
                {formErrors.assessmentName && <span className="academic-field-error">{formErrors.assessmentName}</span>}
              </label>
              <div className="management-form-row">
                <label>
                  Score <span>(optional)</span>
                  <input
                    aria-invalid={Boolean(formErrors.score)}
                    max="9999.99"
                    min="0"
                    name="score"
                    onChange={updateField}
                    step="0.01"
                    type="number"
                    value={form.score}
                  />
                  {formErrors.score && <span className="academic-field-error">{formErrors.score}</span>}
                </label>
                <label>
                  Maximum score <span>(optional)</span>
                  <input
                    aria-invalid={Boolean(formErrors.maxScore)}
                    max="9999.99"
                    min="0.01"
                    name="maxScore"
                    onChange={updateField}
                    step="0.01"
                    type="number"
                    value={form.maxScore}
                  />
                  {formErrors.maxScore && <span className="academic-field-error">{formErrors.maxScore}</span>}
                </label>
              </div>
              <label>
                Grade date
                <input
                  aria-invalid={Boolean(formErrors.gradeDate)}
                  name="gradeDate"
                  onChange={updateField}
                  required
                  type="date"
                  value={form.gradeDate}
                />
                {formErrors.gradeDate && <span className="academic-field-error">{formErrors.gradeDate}</span>}
              </label>
              <label>
                Remarks <span>(optional)</span>
                <textarea
                  aria-invalid={Boolean(formErrors.remarks)}
                  maxLength={255}
                  name="remarks"
                  onChange={updateField}
                  rows={3}
                  value={form.remarks}
                />
                {formErrors.remarks && <span className="academic-field-error">{formErrors.remarks}</span>}
              </label>
              <div className="academic-form-actions">
                <button className="management-button" disabled={saving || recordsLoading
                  || Object.keys(formErrors).length > 0} type="submit">
                  {saving ? "Saving…" : editingId ? "Save changes" : "Save grade"}
                </button>
                <button
                  className="management-button management-button-secondary"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingId(null);
                  }}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {recordsLoading ? (
            <div className="management-card" role="status">Loading grades…</div>
          ) : enrollments.length === 0 ? (
            <div className="management-card management-empty">
              <h2>No students enrolled</h2>
              <p>Enroll students in this class before recording grades.</p>
            </div>
          ) : records.length === 0 ? (
            <div className="management-card management-empty">
              <h2>No grades recorded</h2>
              <p>There are no grade records for {selectedClass?.className || "this class"} yet.</p>
            </div>
          ) : (
            <div className="management-card management-table-wrap">
              <table className="management-table academic-record-table">
                <thead>
                  <tr><th>Student</th><th>Assessment</th><th>Date</th><th>Score</th><th>Remarks</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {records.map((grade) => (
                    <tr key={grade.id}>
                      <td>{getFullName(grade.studentClass?.student) || "Student"}</td>
                      <td>{grade.assessmentName}</td>
                      <td>{grade.gradeDate}</td>
                      <td>{displayScore(grade)}</td>
                      <td>{grade.remarks || "—"}</td>
                      <td>
                        <button
                          className="management-button management-button-secondary"
                          disabled={saving}
                          onClick={() => startEdit(grade)}
                          type="button"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default Grades;
