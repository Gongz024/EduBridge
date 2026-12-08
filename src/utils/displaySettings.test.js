import { describe, expect, it } from "vitest";
import { resolveTheme, TEXT_SIZES } from "./displaySettings";

describe("display settings", () => {
  it("resolves the device theme only for 'system'", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("keeps 16px as the default root size so rem values match the old px", () => {
    expect(TEXT_SIZES.default).toBe(16);
  });
});
