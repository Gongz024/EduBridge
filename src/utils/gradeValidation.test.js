import { describe, expect, it } from "vitest";
import { validateGradeForm } from "./gradeValidation";

const validForm = {
  studentClassId: "21",
  assessmentName: "Unit test",
  score: "18.5",
  maxScore: "20",
  gradeDate: "2026-12-04",
  remarks: "",
};

describe("grade form validation", () => {
  it("accepts an optional valid decimal score", () => {
    expect(validateGradeForm(validForm)).toEqual({});
    expect(validateGradeForm({ ...validForm, score: "", maxScore: "" })).toEqual({});
  });

  it.each([
    ["-1", "20"],
    ["10000", "10000"],
    ["1.234", "2"],
  ])("rejects invalid score values", (score, maxScore) => {
    expect(validateGradeForm({ ...validForm, score, maxScore }).score).toBeTruthy();
  });

  it("rejects zero maximum and score greater than maximum", () => {
    expect(validateGradeForm({ ...validForm, score: "0", maxScore: "0" }).maxScore)
      .toBe("Maximum score must be greater than zero.");
    expect(validateGradeForm({ ...validForm, score: "21", maxScore: "20" }).score)
      .toBe("Score cannot exceed the maximum score.");
  });

  it("requires the existing enrollment, assessment name, and date fields", () => {
    expect(validateGradeForm({
      ...validForm,
      studentClassId: "",
      assessmentName: " ",
      gradeDate: "",
    })).toMatchObject({
      studentClassId: "Select an enrolled student.",
      assessmentName: "An assessment name is required.",
      gradeDate: "A grade date is required.",
    });
  });
});
