
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import "./auth.css";

import { AuthProvider } from "./context/AuthProvider";
import { useAuth } from "./context/useAuth";
import TeacherLayout from "./layouts/TeacherLayout";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Classes from "./pages/Classes";
import ClassDetail from "./pages/ClassDetail";
import Students from "./pages/Students";
import Lessons from "./pages/Lessons";
import LearningMaterials from "./pages/LearningMaterials";
import Homework from "./pages/Homework";
import Attendance from "./pages/Attendance";
import Grades from "./pages/Grades";
import Progress from "./pages/Progress";
import FamilyMissions from "./pages/FamilyMissions";
import Announcements from "./pages/Announcements";
import Settings from "./pages/Settings";
import StudentHome from "./pages/StudentHome";
import StudentClass from "./pages/StudentClass";
import ParentHome from "./pages/ParentHome";

import { getRoleHomePath } from "./utils/user";

function RoleGate({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) return null;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== role) {
    return <Navigate to={getRoleHomePath(user)} replace />;
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          {/* Teacher workspace */}
          <Route element={<TeacherLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/classes" element={<Classes />} />
            <Route path="/classes/:classId" element={<ClassDetail />} />
            <Route path="/students" element={<Students />} />
            <Route path="/lessons" element={<Lessons />} />
            <Route path="/materials" element={<LearningMaterials />} />
            <Route path="/homework" element={<Homework />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/grades" element={<Grades />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/family-missions" element={<FamilyMissions />} />
            <Route path="/announcements" element={<Announcements />} />
            <Route path="/settings" element={<Settings />} />
          </Route>

          {/* Student workspace */}
          <Route
            path="/student"
            element={
              <RoleGate role="STUDENT">
                <StudentHome />
              </RoleGate>
            }
          />
          <Route
            path="/student/classes/:classId"
            element={
              <RoleGate role="STUDENT">
                <StudentClass />
              </RoleGate>
            }
          />

          {/* Parent workspace */}
          <Route
            path="/parent"
            element={
              <RoleGate role="PARENT">
                <ParentHome />
              </RoleGate>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
