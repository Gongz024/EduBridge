import { describe, expect, it } from "vitest";
import { buildMonthGrid, groupByDate, initialMonth } from "./attendanceCalendar";

describe("attendance calendar", () => {
  it("lays out a month in Sunday-first weeks padded with neighbouring days", () => {
    // December 2026 starts on a Tuesday and has 31 days -> 5 weeks
    const weeks = buildMonthGrid(2026, 11);
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toEqual({ key: "2026-11-29", day: 29, inMonth: false });
    expect(weeks[0][2]).toEqual({ key: "2026-12-01", day: 1, inMonth: true });
    expect(weeks[4][4]).toEqual({ key: "2026-12-31", day: 31, inMonth: true });
    expect(weeks[4][6]).toEqual({ key: "2027-01-02", day: 2, inMonth: false });
  });

  it("handles a month that needs six weeks", () => {
    // August 2026 starts on a Saturday
    expect(buildMonthGrid(2026, 7)).toHaveLength(6);
  });

  it("groups records by date and opens on the latest month with a record", () => {
    const records = [
      { id: 1, attendanceDate: "2026-10-05" },
      { id: 2, attendanceDate: "2026-11-02" },
      { id: 3, attendanceDate: "2026-11-02" },
    ];
    expect(groupByDate(records).get("2026-11-02").map((r) => r.id)).toEqual([2, 3]);
    expect(initialMonth(records)).toEqual({ year: 2026, month: 10 });
    expect(initialMonth([], new Date(2026, 3, 9))).toEqual({ year: 2026, month: 3 });
  });
});
