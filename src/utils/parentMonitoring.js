import {
  announcementsApi,
  attendanceApi,
  gradesApi,
  homeworkApi,
  homeworkSubmissionsApi,
  learningMaterialsApi,
  lessonProgressApi,
  lessonsApi,
  studentClassesApi,
} from "../api";

const defaultApis = {
  announcementsApi,
  attendanceApi,
  gradesApi,
  homeworkApi,
  homeworkSubmissionsApi,
  learningMaterialsApi,
  lessonProgressApi,
  lessonsApi,
  studentClassesApi,
};

export async function loadParentMonitoringData(studentId, apis = defaultApis) {
  const [enrollments, submissions] = await Promise.all([
    apis.studentClassesApi.list({ studentId }),
    apis.homeworkSubmissionsApi.list({ studentId }),
  ]);

  const classes = await Promise.all(enrollments.map(async (enrollment) => {
    const schoolClass = enrollment.schoolClass;
    const classId = schoolClass?.id;
    if (!classId) {
      return {
        schoolClass,
        attendance: [],
        grades: [],
        lessons: [],
        homework: [],
        announcements: [],
      };
    }

    const [attendance, grades, lessons, assignments, announcements] = await Promise.all([
      apis.attendanceApi.list({ studentClassId: enrollment.id }),
      apis.gradesApi.list({ studentClassId: enrollment.id }),
      apis.lessonsApi.list({ classId }),
      apis.homeworkApi.list({ classId }),
      apis.announcementsApi.list({ classId }),
    ]);

    const lessonDetails = await Promise.all(lessons.map(async (lesson) => {
      const [materials, progress] = await Promise.all([
        apis.learningMaterialsApi.list({ lessonId: lesson.id }),
        apis.lessonProgressApi.list({ lessonId: lesson.id, studentId }),
      ]);
      return { lesson, materials, progress: progress[0] || null };
    }));

    const homework = assignments.map((assignment) => ({
      assignment,
      submission: submissions.find((item) => item.homework?.id === assignment.id) || null,
    }));

    return {
      schoolClass,
      attendance,
      grades,
      lessons: lessonDetails,
      homework,
      announcements,
    };
  }));

  return {
    studentId: Number(studentId),
    classes,
    attendance: classes.flatMap((schoolClass) => schoolClass.attendance),
    grades: classes.flatMap((schoolClass) => schoolClass.grades),
  };
}

export function summarizeParentMonitoring(data) {
  const classes = data?.classes || [];
  const attendance = data?.attendance || [];
  const grades = data?.grades || [];
  const homework = classes.flatMap((schoolClass) => schoolClass.homework || []);
  const lessons = classes.flatMap((schoolClass) => schoolClass.lessons || []);

  const attendanceCounts = attendance.reduce((counts, record) => {
    const status = record.attendanceStatus;
    if (status) counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, {});

  return {
    classCount: classes.length,
    attendanceCount: attendance.length,
    attendanceCounts,
    gradeCount: grades.length,
    scoredGradeCount: grades.filter((grade) => grade.score != null).length,
    homeworkCount: homework.length,
    submittedHomeworkCount: homework.filter((item) => item.submission).length,
    reviewedHomeworkCount: homework.filter((item) => item.submission?.status === "GRADED").length,
    lessonCount: lessons.length,
    completedLessonCount: lessons.filter((item) => item.progress?.status === "COMPLETED").length,
  };
}

/** Just one child's attendance and grades across their classes (for the parent Attendance and Grades pages). */
export async function loadChildRecords(studentId, apis = defaultApis) {
  const enrollments = await apis.studentClassesApi.list({ studentId });
  const perEnrollment = await Promise.all(enrollments.map(async (enrollment) => {
    const [attendance, grades] = await Promise.all([
      apis.attendanceApi.list({ studentClassId: enrollment.id }),
      apis.gradesApi.list({ studentClassId: enrollment.id }),
    ]);
    // records don't always carry their class; attach the enrollment so class names and filters work
    const withEnrollment = (record) => ({ ...record, studentClass: record.studentClass?.schoolClass ? record.studentClass : enrollment });
    return { attendance: attendance.map(withEnrollment), grades: grades.map(withEnrollment) };
  }));
  return {
    studentId: Number(studentId),
    attendance: perEnrollment.flatMap((item) => item.attendance),
    grades: perEnrollment.flatMap((item) => item.grades),
  };
}
