import { describe, expect, it } from "vitest";
import { getRoleHomePath } from "./user";

describe("role dashboard routing", () => {
  it.each([
    ["TEACHER", "/dashboard"],
    ["STUDENT", "/student"],
    ["PARENT", "/parent"],
  ])("routes %s to its dashboard", (role, expectedPath) => {
    expect(getRoleHomePath({ role })).toBe(expectedPath);
  });

  it("sends unknown roles to login", () => {
    expect(getRoleHomePath({ role: "ADMIN" })).toBe("/login");
  });
});
