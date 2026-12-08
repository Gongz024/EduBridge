import AttendanceCalendar from "../components/AttendanceCalendar";
import ChildPicker from "../components/ChildPicker";
import { useLinkedChildren } from "../utils/useLinkedChildren";
import "./ClassManagement.css";

function ParentAttendance() {
  const linked = useLinkedChildren();

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">FAMILY</p>
          <h1>Attendance</h1>
          <p className="page-description">Each day shows your child’s attendance in every class that recorded it.</p>
        </div>
      </header>

      <ChildPicker linked={linked}>
        {(link) => <AttendanceCalendar key={link.student.id} student={link.student} />}
      </ChildPicker>
    </section>
  );
}

export default ParentAttendance;
