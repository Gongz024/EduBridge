import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, ChevronDown, LogOut, UserRound } from "lucide-react";
import { notificationsApi } from "../../api";
import { getPageTitle } from "../../config/navigation";
import { useAuth } from "../../context/useAuth";
import { getFullName, getInitials, getRoleLabel } from "../../utils/user";

function Topbar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const pageTitle = getPageTitle(pathname);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="breadcrumb">
          <span>{user.role === "TEACHER" ? "Teacher Workspace" : `${getRoleLabel(user)} View`}</span>

          {pageTitle && (
            <>
              <span className="breadcrumb-separator">/</span>
              <strong>{pageTitle}</strong>
            </>
          )}
        </div>
      </div>

      <div className="topbar-right">
        <NotificationMenu />

        <AccountMenu />
      </div>
    </header>
  );
}

// Closes a top-bar panel on an outside click or Escape.
function useDismiss(open, setOpen, menuRef, buttonRef) {
  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, setOpen, menuRef, buttonRef]);
}

function notificationLink(notification, user) {
  const classId = notification.schoolClass?.id;
  if (!classId) return null;
  if (user.role === "TEACHER") return `/classes/${classId}`;
  if (user.role === "STUDENT") return notification.notificationType === "ENROLLMENT_ACCEPTED" ? `/student/classes/${classId}` : "/student";
  return null;
}

/** The bell: newest notifications first; opening it marks them read. */
function NotificationMenu() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  if (open && openedAt !== pathname) setOpen(false);
  useDismiss(open, setOpen, menuRef, buttonRef);

  useEffect(() => {
    let cancelled = false;
    notificationsApi.list({ userId: user.id })
      .then((result) => {
        if (!cancelled) setNotifications([...result].sort((a, b) => (b.sentAt || "").localeCompare(a.sentAt || "")));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user.id, pathname]);

  const isUnread = (notification) => notification.status?.toUpperCase() === "UNREAD";
  const unreadCount = notifications.filter(isUnread).length;

  function toggle() {
    const opening = !open;
    setOpen(opening);
    setOpenedAt(pathname);
    if (!opening || unreadCount === 0) return;
    // best effort: a failed update only leaves the dot showing
    notifications.filter(isUnread).forEach((notification) => {
      notificationsApi.update(notification.id, { ...notification, status: "READ" }).catch(() => {});
    });
    setNotifications((current) => current.map((notification) => ({ ...notification, status: "READ" })));
  }

  return (
    <div className="account-menu" ref={menuRef}>
      <button
        aria-controls="notification-menu-panel"
        aria-expanded={open}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        className="icon-button notification-button"
        onClick={toggle}
        ref={buttonRef}
        type="button"
      >
        <Bell size={19} />
        {unreadCount > 0 && <span className="notification-dot"></span>}
      </button>

      {open && (
        <div className="account-menu-panel notification-panel" id="notification-menu-panel">
          <div className="account-menu-profile"><strong>Notifications</strong></div>
          {notifications.length === 0 ? (
            <p className="notification-empty">You're all caught up.</p>
          ) : (
            <ul className="notification-list">
              {notifications.slice(0, 10).map((notification) => {
                const link = notificationLink(notification, user);
                const body = (
                  <>
                    <span>{notification.message}</span>
                    {notification.sentAt && (
                      <small>{new Date(notification.sentAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</small>
                    )}
                  </>
                );
                return (
                  <li key={notification.id}>
                    {link ? <Link className="notification-item" to={link}>{body}</Link> : <div className="notification-item">{body}</div>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** The top-right profile button: opens a small panel with the account details and Log out. */
function AccountMenu() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  // close when the page changes
  if (open && openedAt !== pathname) setOpen(false);

  useDismiss(open, setOpen, menuRef, buttonRef);

  return (
    <div className="account-menu" ref={menuRef}>
      <button
        aria-controls="account-menu-panel"
        aria-expanded={open}
        aria-label={`Account menu for ${getFullName(user) || "your account"}`}
        className="profile-button"
        onClick={() => {
          setOpen((current) => !current);
          setOpenedAt(pathname);
        }}
        ref={buttonRef}
        type="button"
      >
        <div className="topbar-avatar">{getInitials(user)}</div>

        <div className="topbar-user">
          <strong>{getFullName(user)}</strong>
          <span>{getRoleLabel(user)}</span>
        </div>

        <ChevronDown aria-hidden="true" size={16} />
      </button>

      {open && (
        <div className="account-menu-panel" id="account-menu-panel">
          <div className="account-menu-profile">
            <strong>{getFullName(user) || "Your account"}</strong>
            <span>{user.email}</span>
            <span>{getRoleLabel(user)}</span>
          </div>
          <Link className="account-menu-item" to="/profile">
            <UserRound aria-hidden="true" size={16} />
            Profile
          </Link>
          <button className="account-menu-item" onClick={logout} type="button">
            <LogOut aria-hidden="true" size={16} />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default Topbar;
