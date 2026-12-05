const DECIMAL_SCORE_PATTERN = /^\d{1,4}(?:\.\d{1,2})?$/;
const MAX_TEXT_LENGTH = 255;

export function validateGradeForm(form) {
  const errors = {};
  const assessmentName = form.assessmentName.trim();
  const score = form.score.trim();
  const maxScore = form.maxScore.trim();
  const remarks = form.remarks.trim();

  if (!form.studentClassId) {
    errors.studentClassId = "Select an enrolled student.";
  }
  if (!assessmentName) {
    errors.assessmentName = "An assessment name is required.";
  } else if (assessmentName.length > MAX_TEXT_LENGTH) {
    errors.assessmentName = "Assessment name cannot exceed 255 characters.";
  }
  if (!form.gradeDate) {
    errors.gradeDate = "A grade date is required.";
  }
  if (score && !DECIMAL_SCORE_PATTERN.test(score)) {
    errors.score = "Enter a non-negative score with up to two decimal places.";
  }
  if (maxScore && !DECIMAL_SCORE_PATTERN.test(maxScore)) {
    errors.maxScore = "Enter a positive maximum with up to two decimal places.";
  } else if (maxScore && Number(maxScore) <= 0) {
    errors.maxScore = "Maximum score must be greater than zero.";
  }
  if (score && maxScore
      && DECIMAL_SCORE_PATTERN.test(score)
      && DECIMAL_SCORE_PATTERN.test(maxScore)
      && Number(score) > Number(maxScore)) {
    errors.score = "Score cannot exceed the maximum score.";
  }
  if (remarks.length > MAX_TEXT_LENGTH) {
    errors.remarks = "Remarks cannot exceed 255 characters.";
  }

  return errors;
}
