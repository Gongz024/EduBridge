import { describe, expect, it } from "vitest";
import { getSafeResourceUrl } from "./resourceUrl";

describe("learning material resource URLs", () => {
  it("normalizes HTTP and HTTPS URLs", () => {
    expect(getSafeResourceUrl(" https://example.com/lesson ")).toBe("https://example.com/lesson");
    expect(getSafeResourceUrl("http://example.com/resource")).toBe("http://example.com/resource");
  });

  it.each(["javascript:alert(1)", "data:text/html,unsafe", "not a URL", ""])(
    "rejects unsafe or invalid URL %s",
    (value) => {
      expect(getSafeResourceUrl(value)).toBeNull();
    },
  );
});
