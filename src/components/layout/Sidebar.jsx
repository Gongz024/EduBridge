import { NavLink, useLocation } from "react-router-dom";
import { getNavigation, isActivePath, settingsItem } from "../../config/navigation";
import { useAuth } from "../../context/useAuth";
import { getRoleLabel } from "../../utils/user";

function navClassName({ isActive }) {
  return `nav-item ${isActive ? "active" : ""}`;
}

function Sidebar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const SettingsIcon = settingsItem.icon;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">E</div>

        <div>
          <div className="brand-name">EduBridge</div>
          <div className="brand-role">
            {user?.role === "TEACHER" ? "Teacher Workspace" : `${getRoleLabel(user)} View`}
          </div>
        </div>
      </div>

      <nav className="sidebar-navigation">
        {getNavigation(user).map((group) => (
          <div className="nav-group" key={group.section}>
            <div className="nav-section-title">{group.section}</div>

            {group.items.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  to={item.path}
                  end={item.end}
                  className={() => navClassName({ isActive: isActivePath(item, pathname) })}
                  key={item.path}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* profile and log out live in the top bar's account menu */}
      <div className="sidebar-bottom">
        <NavLink to={settingsItem.path} className={navClassName}>
          <SettingsIcon size={18} strokeWidth={1.8} />
          <span>{settingsItem.label}</span>
        </NavLink>
      </div>
    </aside>
  );
}

export default Sidebar;
