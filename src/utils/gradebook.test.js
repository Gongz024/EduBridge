import { describe, expect, it } from "vitest";
import { buildGradebook } from "./gradebook";

const ana = { id: 1, student: { id: 10 } };
const ben = { id: 2, student: { id: 20 } };
const grade = (id, studentClassId, assessmentName, gradeDate, score, maxScore) =>
  ({ id, studentClass: { id: studentClassId }, assessmentName, gradeDate, score, maxScore });

describe("buildGradebook", () => {
  it("lays out every student against every assessment, oldest first", () => {
    const { columns, rows } = buildGradebook([ana, ben], [
      grade(1, 1, "Quiz 2", "2026-03-10", 8, 10),
      grade(2, 1, "Quiz 1", "2026-03-01", 5, 10),
      grade(3, 2, "quiz 1 ", "2026-03-02", 10, 10),
    ]);

    expect(columns.map((column) => column.name)).toEqual(["Quiz 1", "Quiz 2"]);
    expect(rows[0].grades.map((g) => g?.id)).toEqual([2, 1]);
    expect(rows[1].grades.map((g) => g?.id)).toEqual([3, undefined]);
    expect(rows[0].average).toBeCloseTo(65);
    expect(rows[1].average).toBeCloseTo(100);
  });

  it("gives students without scores no average", () => {
    const { rows } = buildGradebook([ana], [grade(1, 1, "Project", "2026-03-01", null, null)]);
    expect(rows[0].average).toBeNull();
  });
});
