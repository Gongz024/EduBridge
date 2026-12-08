import AcademicRecordHistory from "./AcademicRecordHistory";
import { useChildRecords } from "../utils/useLinkedChildren";
import { getFullName } from "../utils/user";
import "./RecordViews.css";

/** Average grade and grade history for one student; used by the parent and student Grades pages. */
function GradeSummary({ student }) {
  const { records, error, loading, reload } = useChildRecords(student.id);

  if (loading) {
    return <div className="management-card" role="status">Loading grades…</div>;
  }
  if (error) {
    return (
      <div className="management-card">
        <p className="management-error" role="alert">{error}</p>
        <button className="management-button management-button-secondary" onClick={reload} type="button">
          Try again
        </button>
      </div>
    );
  }

  const percents = records.grades
    .filter((grade) => grade.score != null && grade.maxScore > 0)
    .map((grade) => (grade.score / grade.maxScore) * 100);
  const average = percents.length ? Math.round(percents.reduce((sum, value) => sum + value, 0) / percents.length) : null;

  return (
    <section className="management-card parent-records-card" aria-label={`Grades for ${getFullName(student)}`}>
      <p>
        <strong>Average grade:</strong>{" "}
        {average == null ? "No scored grades yet" : `${average}% across ${percents.length} scored assessments`}
      </p>
      <AcademicRecordHistory grades={records.grades} showAttendance={false} />
    </section>
  );
}

export default GradeSummary;
