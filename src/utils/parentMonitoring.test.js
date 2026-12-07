import { describe, expect, it, vi } from "vitest";
import { loadParentMonitoringData, summarizeParentMonitoring } from "./parentMonitoring";

function createMonitoringApis() {
  const studentClassesApi = {
    list: vi.fn(async ({ studentId }) => [{
      id: studentId * 10,
      schoolClass: { id: studentId * 100, className: `Class ${studentId}` },
    }]),
  };
  const homeworkSubmissionsApi = {
    list: vi.fn(async ({ studentId }) => [{
      homework: { id: studentId * 1000 },
      status: "GRADED",
      score: 9,
    }]),
  };
  const attendanceApi = {
    list: vi.fn(async ({ studentClassId }) => [{
      id: studentClassId,
      attendanceStatus: "PRESENT",
    }]),
  };
  const gradesApi = {
    list: vi.fn(async ({ studentClassId }) => [{
      id: studentClassId,
      score: 9,
      maxScore: 10,
    }]),
  };
  const lessonsApi = {
    list: vi.fn(async ({ classId }) => [{ id: classId, title: `Lesson ${classId}` }]),
  };
  const learningMaterialsApi = {
    list: vi.fn(async () => []),
  };
  const lessonProgressApi = {
    list: vi.fn(async ({ studentId }) => [{
      status: studentId === 1 ? "COMPLETED" : "IN_PROGRESS",
    }]),
  };
  const homeworkApi = {
    list: vi.fn(async ({ classId }) => [{ id: classId * 10, title: `Homework ${classId}` }]),
  };

  const announcementsApi = {
    list: vi.fn(async ({ classId }) => [{ id: classId, title: `News ${classId}` }]),
  };

  return {
    announcementsApi,
    studentClassesApi,
    homeworkSubmissionsApi,
    attendanceApi,
    gradesApi,
    lessonsApi,
    learningMaterialsApi,
    lessonProgressApi,
    homeworkApi,
  };
}

describe("parent monitoring data", () => {
  it("loads the selected child's records and replaces them when switching children", async () => {
    const apis = createMonitoringApis();

    const firstChild = await loadParentMonitoringData(1, apis);
    const secondChild = await loadParentMonitoringData(2, apis);

    expect(firstChild.studentId).toBe(1);
    expect(firstChild.classes[0].schoolClass.className).toBe("Class 1");
    expect(firstChild.attendance[0].id).toBe(10);
    expect(firstChild.grades[0].id).toBe(10);
    expect(firstChild.classes[0].lessons[0].progress.status).toBe("COMPLETED");
    expect(firstChild.classes[0].homework[0].submission.status).toBe("GRADED");

    expect(secondChild.studentId).toBe(2);
    expect(secondChild.classes[0].schoolClass.className).toBe("Class 2");
    expect(secondChild.attendance[0].id).toBe(20);
    expect(secondChild.grades[0].id).toBe(20);
    expect(secondChild.classes[0].lessons[0].progress.status).toBe("IN_PROGRESS");
    expect(secondChild.classes[0].homework[0].submission.status).toBe("GRADED");
    expect(secondChild.classes[0].announcements[0].title).toBe("News 200");
    expect(apis.studentClassesApi.list).toHaveBeenNthCalledWith(2, { studentId: 2 });
    expect(apis.homeworkSubmissionsApi.list).toHaveBeenNthCalledWith(2, { studentId: 2 });
    expect(apis.lessonProgressApi.list).toHaveBeenNthCalledWith(
      2,
      { lessonId: 200, studentId: 2 },
    );
  });

  it("summarizes only available records without treating empty data as success", () => {
    expect(summarizeParentMonitoring({
      classes: [{
        homework: [
          { submission: { status: "GRADED" } },
          { submission: null },
        ],
        lessons: [
          { progress: { status: "COMPLETED" } },
          { progress: null },
        ],
      }],
      attendance: [
        { attendanceStatus: "PRESENT" },
        { attendanceStatus: "ABSENT" },
      ],
      grades: [{ score: 9 }, { score: null }],
    })).toEqual({
      classCount: 1,
      attendanceCount: 2,
      attendanceCounts: { PRESENT: 1, ABSENT: 1 },
      gradeCount: 2,
      scoredGradeCount: 1,
      homeworkCount: 2,
      submittedHomeworkCount: 1,
      reviewedHomeworkCount: 1,
      lessonCount: 2,
      completedLessonCount: 1,
    });

    expect(summarizeParentMonitoring(null)).toEqual({
      classCount: 0,
      attendanceCount: 0,
      attendanceCounts: {},
      gradeCount: 0,
      scoredGradeCount: 0,
      homeworkCount: 0,
      submittedHomeworkCount: 0,
      reviewedHomeworkCount: 0,
      lessonCount: 0,
      completedLessonCount: 0,
    });
  });
});
