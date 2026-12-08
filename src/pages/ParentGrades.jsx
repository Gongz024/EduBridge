import ChildPicker from "../components/ChildPicker";
import GradeSummary from "../components/GradeSummary";
import { useLinkedChildren } from "../utils/useLinkedChildren";
import "./ClassManagement.css";

function ParentGrades() {
  const linked = useLinkedChildren();

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">FAMILY</p>
          <h1>Grades</h1>
          <p className="page-description">Every assessment your child’s teachers have recorded, newest first.</p>
        </div>
      </header>

      <ChildPicker linked={linked}>
        {(link) => <GradeSummary key={link.student.id} student={link.student} />}
      </ChildPicker>
    </section>
  );
}

export default ParentGrades;
