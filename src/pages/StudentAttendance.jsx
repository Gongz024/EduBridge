import AttendanceCalendar from "../components/AttendanceCalendar";
import { useAuth } from "../context/useAuth";
import "./ClassManagement.css";

function StudentAttendance() {
  const { user } = useAuth();

  return (
    <section className="management-page">
      <header className="management-heading">
        <div>
          <p className="eyebrow">LEARNING</p>
          <h1>Attendance</h1>
          <p className="page-description">Each day shows your attendance in every class that recorded it.</p>
        </div>
      </header>

      <AttendanceCalendar student={user} />
    </section>
  );
}

export default StudentAttendance;
