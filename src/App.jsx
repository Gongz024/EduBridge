
import { BrowserRouter, Routes, Route } from "react-router-dom";

import "./auth.css";

import { AuthProvider } from "./context/AuthProvider";
import WorkspaceLayout from "./layouts/WorkspaceLayout";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Classes from "./pages/Classes";
import ClassDetail from "./pages/ClassDetail";
import Students from "./pages/Students";
import Lessons from "./pages/Lessons";
import LearningMaterials from "./pages/LearningMaterials";
import Homework from "./pages/Homework";
import FamilyMissions from "./pages/FamilyMissions";
import Announcements from "./pages/Announcements";
import Settings from "./pages/Settings";
import StudentProgress from "./pages/StudentProgress";
import StudentHome from "./pages/StudentHome";
import StudentClass from "./pages/StudentClass";
import StudentAttendance from "./pages/StudentAttendance";
import StudentGrades from "./pages/StudentGrades";
import ParentHome from "./pages/ParentHome";
import ParentAttendance from "./pages/ParentAttendance";
import ParentGrades from "./pages/ParentGrades";
import Profile from "./pages/Profile";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route element={<WorkspaceLayout role="TEACHER" />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/classes" element={<Classes />} />
            <Route path="/classes/:classId" element={<ClassDetail />} />
            <Route path="/classes/:classId/students/:studentId" element={<StudentProgress />} />
            <Route path="/students" element={<Students />} />
            <Route path="/lessons" element={<Lessons />} />
            <Route path="/materials" element={<LearningMaterials />} />
            <Route path="/homework" element={<Homework />} />
            <Route path="/family-missions" element={<FamilyMissions />} />
            <Route path="/announcements" element={<Announcements />} />
          </Route>

          <Route element={<WorkspaceLayout role="STUDENT" />}>
            <Route path="/student" element={<StudentHome />} />
            <Route path="/student/classes/:classId" element={<StudentClass />} />
            <Route path="/student/attendance" element={<StudentAttendance />} />
            <Route path="/student/grades" element={<StudentGrades />} />
          </Route>

          <Route element={<WorkspaceLayout role="PARENT" />}>
            <Route path="/parent" element={<ParentHome />} />
            <Route path="/parent/attendance" element={<ParentAttendance />} />
            <Route path="/parent/grades" element={<ParentGrades />} />
          </Route>

          <Route element={<WorkspaceLayout />}>
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
