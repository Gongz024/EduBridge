import { useCallback, useEffect, useState } from "react";
import { gradesApi, studentClassesApi } from "../api";
import { buildGradebook } from "../utils/gradebook";
import { validateGradeForm } from "../utils/gradeValidation";
import { getFullName } from "../utils/user";
import "./AcademicRecordHistory.css";

function localDateValue(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function createForm(values = {}) {
  return {
    studentClassId: "",
    assessmentName: "",
    score: "",
    maxScore: "",
    gradeDate: localDateValue(),
    remarks: "",
    ...values,
  };
}

function displayScore(grade) {
  if (grade.score == null) return "Not scored";
  return grade.maxScore == null ? String(grade.score) : `${grade.score} / ${grade.maxScore}`;
}

// The grades tab of a class page: every student against every assessment in one table.
function ClassGrades({ classId }) {
  const [enrollments, setEnrollments] = useState([]);
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(() => createForm());
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadClassRecords = useCallback(async () => {
    const [classEnrollments, teacherGrades] = await Promise.all([
      studentClassesApi.list({ classId }),
      gradesApi.list(),
    ]);
    const enrollmentIds = new Set(classEnrollments.map((enrollment) => enrollment.id));
    return {
      enrollments: classEnrollments,
      records: teacherGrades.filter((grade) => enrollmentIds.has(grade.studentClass?.id)),
    };
  }, [classId]);

  useEffect(() => {
    let cancelled = false;
    loadClassRecords()
      .then((data) => {
        if (cancelled) return;
        setEnrollments(data.enrollments);
        setRecords(data.records);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || "Unable to load grades for this class.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadClassRecords]);

  function openForm(values, gradeId = null) {
    setForm(createForm(values));
    setEditingId(gradeId);
    setFormOpen(true);
    setError("");
    setSuccess("");
  }

  function startEdit(grade) {
    openForm({
      studentClassId: String(grade.studentClass?.id || ""),
      assessmentName: grade.assessmentName || "",
      score: grade.score == null ? "" : String(grade.score),
      maxScore: grade.maxScore == null ? "" : String(grade.maxScore),
      gradeDate: grade.gradeDate || localDateValue(),
      remarks: grade.remarks || "",
    }, grade.id);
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
        const data = await loadClassRecords();
        setEnrollments(data.enrollments);
        setRecords(data.records);
      } catch {
        setSuccess("");
        setError("The grade was saved, but the table could not be refreshed.");
      }
    } catch (requestError) {
      setError(requestError.message || "Unable to save this grade.");
    } finally {
      setSaving(false);
    }
  }

  const { columns, rows } = buildGradebook(enrollments, records);
  const formErrors = validateGradeForm(form);

  return (
    <>
      {error && <p className="management-message management-error" role="alert">{error}</p>}
      {success && <p className="management-message management-success" role="status">{success}</p>}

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
              list="class-assessment-names"
              maxLength={255}
              name="assessmentName"
              onChange={updateField}
              required
              value={form.assessmentName}
            />
            <datalist id="class-assessment-names">
              {columns.map((column) => <option key={column.key} value={column.name} />)}
            </datalist>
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
            <button className="management-button" disabled={saving || Object.keys(formErrors).length > 0} type="submit">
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

      <section className="management-card">
        <div className="attendance-sheet-heading">
          <div>
            <h2>Gradebook</h2>
            <p>
              {rows.length} student{rows.length === 1 ? "" : "s"} · {columns.length} assessment{columns.length === 1 ? "" : "s"}.
              Select a score to edit it, or + to record a missing one.
            </p>
          </div>
          <button
            className="management-button"
            disabled={loading || saving || enrollments.length === 0}
            onClick={() => openForm({ studentClassId: String(enrollments[0]?.id || "") })}
            type="button"
          >
            Record grade
          </button>
        </div>

        {loading ? (
          <p role="status">Loading grades…</p>
        ) : enrollments.length === 0 ? (
          <div className="management-empty">
            <h2>No students enrolled</h2>
            <p>Enroll students in this class before recording grades.</p>
          </div>
        ) : (
          <div className="management-table-wrap">
            <table className="management-table academic-record-table gradebook-table">
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  {columns.map((column) => (
                    <th key={column.key} scope="col">
                      {column.name}
                      {column.date && <span className="gradebook-date">{column.date}</span>}
                    </th>
                  ))}
                  <th scope="col">Average</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ enrollment, grades, average }) => {
                  const name = getFullName(enrollment.student) || "Student";
                  return (
                    <tr key={enrollment.id}>
                      <th scope="row">{name}</th>
                      {grades.map((grade, index) => (
                        <td key={columns[index].key}>
                          {grade ? (
                            <button
                              aria-label={`Edit ${columns[index].name} for ${name}`}
                              className="gradebook-cell"
                              disabled={saving}
                              onClick={() => startEdit(grade)}
                              title={grade.remarks || undefined}
                              type="button"
                            >
                              {displayScore(grade)}
                            </button>
                          ) : (
                            <button
                              aria-label={`Record ${columns[index].name} for ${name}`}
                              className="gradebook-cell gradebook-missing"
                              disabled={saving}
                              onClick={() => openForm({
                                studentClassId: String(enrollment.id),
                                assessmentName: columns[index].name,
                                gradeDate: columns[index].date || localDateValue(),
                              })}
                              type="button"
                            >
                              +
                            </button>
                          )}
                        </td>
                      ))}
                      <td><strong>{average == null ? "—" : `${average.toFixed(1)}%`}</strong></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {columns.length === 0 && <p className="academic-record-empty">No grades recorded for this class yet.</p>}
          </div>
        )}
      </section>
    </>
  );
}

export default ClassGrades;
