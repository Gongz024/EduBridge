
import { Navigate, Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/layout/Sidebar";
import Topbar from "../components/layout/Topbar";
import { useAuth } from "../context/useAuth";
import { getRoleHomePath } from "../utils/user";

// roles: who may open the pages inside; anyone else goes to their own home.
function TeacherLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user.role !== "TEACHER") {
    return <Navigate to={getRoleHomePath(user)} replace />;
  }

  return (
    <div className="app-shell">
      <Sidebar />

      <div className="main-area">
        <Topbar />

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default TeacherLayout;
