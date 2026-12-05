export const MAX_HOMEWORK_TITLE_LENGTH = 255;
export const MAX_HOMEWORK_INSTRUCTIONS_LENGTH = 16000;

function pad(value) {
  return String(value).padStart(2, "0");
}

export function getLocalDateTimeMinimum(now = new Date()) {
  const minimum = new Date(now.getTime());
  const hasRemainingSeconds = minimum.getSeconds() > 0 || minimum.getMilliseconds() > 0;
  minimum.setSeconds(0, 0);
  if (hasRemainingSeconds) minimum.setMinutes(minimum.getMinutes() + 1);

  return `${minimum.getFullYear()}-${pad(minimum.getMonth() + 1)}-${pad(minimum.getDate())}`
    + `T${pad(minimum.getHours())}:${pad(minimum.getMinutes())}`;
}

export function validateHomeworkForm(form, now = new Date()) {
  const errors = {};
  const title = form.title.trim();
  const instructions = form.description.trim();

  if (!form.schoolClassId) {
    errors.schoolClassId = "Choose a class.";
  }
  if (!title) {
    errors.title = "A homework title is required.";
  } else if (title.length > MAX_HOMEWORK_TITLE_LENGTH) {
    errors.title = `The title cannot exceed ${MAX_HOMEWORK_TITLE_LENGTH} characters.`;
  }
  if (!instructions) {
    errors.description = "Homework instructions are required.";
  } else if (instructions.length > MAX_HOMEWORK_INSTRUCTIONS_LENGTH) {
    errors.description = `Instructions cannot exceed ${MAX_HOMEWORK_INSTRUCTIONS_LENGTH} characters.`;
  }
  if (!form.dueDate) {
    errors.dueDate = "A due date and time are required.";
  } else {
    const dueDate = new Date(form.dueDate);
    if (Number.isNaN(dueDate.getTime())) {
      errors.dueDate = "Enter a valid due date and time.";
    } else if (dueDate.getTime() <= now.getTime()) {
      errors.dueDate = "The due date and time must be in the future.";
    }
  }

  return errors;
}
