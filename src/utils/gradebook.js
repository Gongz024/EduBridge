export function assessmentKey(name) {
  return (name || "").trim().toLowerCase();
}

export function gradePercent(grade) {
  return grade?.score != null && Number(grade.maxScore) > 0
    ? (Number(grade.score) / Number(grade.maxScore)) * 100
    : null;
}

// One row per enrolled student, one column per assessment name, oldest assessment first.
// shortcut: two grades with the same assessment name for one student show only the newest; key by name+date if that becomes common.
export function buildGradebook(enrollments, grades) {
  const assessments = new Map();
  const cells = new Map();
  const newestFirst = [...grades].sort((a, b) =>
    (b.gradeDate || "").localeCompare(a.gradeDate || "") || Number(b.id || 0) - Number(a.id || 0));

  newestFirst.forEach((grade) => {
    const key = assessmentKey(grade.assessmentName);
    if (!key) return;
    const known = assessments.get(key);
    if (!known || (grade.gradeDate || "") < known.date) {
      assessments.set(key, { key, name: grade.assessmentName.trim(), date: grade.gradeDate || "" });
    }
    const cellKey = `${grade.studentClass?.id}|${key}`;
    if (!cells.has(cellKey)) cells.set(cellKey, grade);
  });

  const columns = [...assessments.values()].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));

  const rows = enrollments.map((enrollment) => {
    const grades = columns.map((column) => cells.get(`${enrollment.id}|${column.key}`) || null);
    const percents = grades.map(gradePercent).filter((value) => value != null);
    return {
      enrollment,
      grades,
      average: percents.length ? percents.reduce((sum, value) => sum + value, 0) / percents.length : null,
    };
  });

  return { columns, rows };
}
