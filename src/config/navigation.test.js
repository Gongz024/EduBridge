import { describe, expect, it } from "vitest";
import { getPageTitle } from "./navigation";

describe("page titles for the breadcrumb and sidebar", () => {
  it.each([
    ["/dashboard", "Dashboard"],
    ["/classes/4", "My Classes"],
    ["/classes/4/students/9", "My Classes"],
    ["/student", "My Classes"],
    ["/student/classes/4", "My Classes"],
    ["/student/attendance", "Attendance"],
    ["/student/grades", "Grades"],
    ["/parent", "My Children"],
    ["/parent/attendance", "Attendance"],
    ["/parent/grades", "Grades"],
    ["/profile", "Profile"],
    ["/settings", "Settings"],
  ])("%s is titled %s", (pathname, title) => {
    expect(getPageTitle(pathname)).toBe(title);
  });
});
