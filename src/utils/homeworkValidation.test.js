import { describe, expect, it } from "vitest";
import {
  getLocalDateTimeMinimum,
  MAX_HOMEWORK_INSTRUCTIONS_LENGTH,
  MAX_HOMEWORK_TITLE_LENGTH,
  validateHomeworkForm,
} from "./homeworkValidation";

const validForm = {
  schoolClassId: "12",
  title: "Basic operations",
  description: "Complete the worksheet.",
  dueDate: "2026-12-10T11:59",
};

describe("homework form validation", () => {
  it("accepts a future local deadline", () => {
    expect(validateHomeworkForm(
      { ...validForm, dueDate: "2026-12-04T12:01" },
      new Date(2026, 11, 4, 12, 0, 30),
    )).toEqual({});
  });

  it("rejects a deadline that has passed", () => {
    expect(validateHomeworkForm(
      { ...validForm, dueDate: "2026-12-04T11:59" },
      new Date(2026, 11, 4, 12, 0),
    ).dueDate).toBe("The due date and time must be in the future.");
  });

  it("requires a class, title, instructions, and due date", () => {
    const errors = validateHomeworkForm({
      schoolClassId: "",
      title: "   ",
      description: " \n ",
      dueDate: "",
    });

    expect(errors).toMatchObject({
      schoolClassId: "Choose a class.",
      title: "A homework title is required.",
      description: "Homework instructions are required.",
      dueDate: "A due date and time are required.",
    });
  });

  it("applies the existing title column limit and a bounded instructions limit", () => {
    const errors = validateHomeworkForm({
      ...validForm,
      title: "T".repeat(MAX_HOMEWORK_TITLE_LENGTH + 1),
      description: "I".repeat(MAX_HOMEWORK_INSTRUCTIONS_LENGTH + 1),
    });

    expect(errors.title).toBe(`The title cannot exceed ${MAX_HOMEWORK_TITLE_LENGTH} characters.`);
    expect(errors.description).toBe(
      `Instructions cannot exceed ${MAX_HOMEWORK_INSTRUCTIONS_LENGTH} characters.`,
    );
  });

  it("sets a local datetime minimum rounded to the next available minute", () => {
    expect(getLocalDateTimeMinimum(new Date(2026, 11, 4, 12, 0, 30)))
      .toBe("2026-12-04T12:01");
    expect(getLocalDateTimeMinimum(new Date(2026, 11, 4, 12, 0, 0)))
      .toBe("2026-12-04T12:00");
  });
});
