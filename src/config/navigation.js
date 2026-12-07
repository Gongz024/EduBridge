import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  FolderOpen,
  ClipboardList,
  CalendarCheck,
  ClipboardCheck,
  HeartHandshake,
  Megaphone,
  Settings,
  Home,
} from "lucide-react";

export const navigation = [
  {
    section: "Overview",
    items: [{ label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    section: "Teaching",
    items: [
      { label: "My Classes", path: "/classes", icon: GraduationCap },
      { label: "Students", path: "/students", icon: Users },
      { label: "Lessons", path: "/lessons", icon: BookOpen },
      { label: "Learning Materials", path: "/materials", icon: FolderOpen },
      { label: "Homework & Activities", path: "/homework", icon: ClipboardList },
    ],
  },
  {
    section: "Engagement",
    items: [
      { label: "Family Missions", path: "/family-missions", icon: HeartHandshake },
      { label: "Announcements", path: "/announcements", icon: Megaphone },
    ],
  },
];

export const studentNavigation = [
  {
    section: "Learning",
    items: [
      // "also": another path prefix that counts as this item (a class opened from My Classes)
      { label: "My Classes", path: "/student", icon: GraduationCap, end: true, also: "/student/classes" },
      { label: "Attendance", path: "/student/attendance", icon: CalendarCheck },
      { label: "Grades", path: "/student/grades", icon: ClipboardCheck },
    ],
  },
];

export const parentNavigation = [
  {
    section: "Family",
    items: [
      { label: "My Children", path: "/parent", icon: Home, end: true },
      { label: "Attendance", path: "/parent/attendance", icon: CalendarCheck },
      { label: "Grades", path: "/parent/grades", icon: ClipboardCheck },
    ],
  },
];

const navigationByRole = { TEACHER: navigation, STUDENT: studentNavigation, PARENT: parentNavigation };

export function getNavigation(user) {
  return navigationByRole[user?.role] ?? [];
}

export const settingsItem = { label: "Settings", path: "/settings", icon: Settings };

// reached from the top bar's account menu, listed here for the breadcrumb title
export const profileItem = { label: "Profile", path: "/profile", end: true };

export function isActivePath(item, pathname) {
  return (item.end ? pathname === item.path : pathname.startsWith(item.path))
    || Boolean(item.also && pathname.startsWith(item.also));
}

export function getPageTitle(pathname) {
  const items = [...[...navigation, ...studentNavigation, ...parentNavigation].flatMap((group) => group.items), settingsItem, profileItem];

  // the longest matching path wins, so /parent/grades is "Grades", not "My Children"
  const match = items
    .filter((item) => isActivePath(item, pathname))
    .sort((a, b) => b.path.length - a.path.length)[0];

  return match ? match.label : "";
}
