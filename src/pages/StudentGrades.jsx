import GradeSummary from "../components/GradeSummary";
import { useAuth } from "../context/useAuth";
import "./ClassManagement.css";

function StudentGrades() {
  const { user } = useAuth();

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">LEARNING</p>
          <h1>Grades</h1>
          <p className="page-description">Every assessment your teachers have recorded, newest first.</p>
        </div>
      </header>

      <GradeSummary student={user} />
    </section>
  );
}

export default StudentGrades;
