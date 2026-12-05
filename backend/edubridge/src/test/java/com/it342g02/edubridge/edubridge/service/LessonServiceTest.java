package com.it342g02.edubridge.edubridge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Lesson;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.LearningMaterialRepository;
import com.it342g02.edubridge.edubridge.repository.LessonProgressRepository;
import com.it342g02.edubridge.edubridge.repository.LessonRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

class LessonServiceTest {
    private final LessonRepository repository = mock(LessonRepository.class);
    private final SchoolClassService schoolClassService = mock(SchoolClassService.class);
    private final StudentClassRepository studentClassRepository = mock(StudentClassRepository.class);
    private final ParentStudentRepository parentStudentRepository = mock(ParentStudentRepository.class);
    private final LearningMaterialRepository learningMaterialRepository = mock(LearningMaterialRepository.class);
    private final LessonProgressRepository lessonProgressRepository = mock(LessonProgressRepository.class);
    private final LessonService service = new LessonService(
            repository,
            schoolClassService,
            studentClassRepository,
            parentStudentRepository,
            learningMaterialRepository,
            lessonProgressRepository);

    @Test
    void createPublishesLessonInAuthenticatedTeachersClass() {
        User teacher = user(11L, Role.TEACHER);
        SchoolClass schoolClass = schoolClass(20L, teacher);
        Lesson lesson = new Lesson();
        lesson.setId(99L);
        lesson.setSchoolClass(schoolClass(20L, user(12L, Role.TEACHER)));
        lesson.setTitle("Fractions");
        when(schoolClassService.requireOwnedClass(teacher, 20L)).thenReturn(schoolClass);
        when(repository.save(any(Lesson.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Lesson created = service.createLesson(teacher, lesson);

        assertNull(created.getId());
        assertSame(schoolClass, created.getSchoolClass());
        assertEquals("PUBLISHED", created.getStatus());
        assertTrue(created.getPublishedAt() != null);
    }

    @Test
    void studentCanReadOnlyPublishedLessonsInEnrolledClasses() {
        User student = user(31L, Role.STUDENT);
        SchoolClass schoolClass = schoolClass(20L, user(11L, Role.TEACHER));
        StudentClass enrollment = new StudentClass();
        enrollment.setSchoolClass(schoolClass);
        Lesson published = lesson(1L, schoolClass, "PUBLISHED");
        Lesson draft = lesson(2L, schoolClass, "DRAFT");
        when(studentClassRepository.findByStudent_Id(31L)).thenReturn(List.of(enrollment));
        when(repository.findBySchoolClass_IdIn(List.of(20L))).thenReturn(List.of(published, draft));

        List<Lesson> visible = service.getAllLessons(student, null);

        assertEquals(List.of(published), visible);
    }

    @Test
    void studentCannotReadLessonsForUnenrolledClasses() {
        User student = user(31L, Role.STUDENT);
        when(studentClassRepository.findByStudent_Id(31L)).thenReturn(List.of());

        assertTrue(service.getAllLessons(student, 20L).isEmpty());
        verify(repository, never()).findBySchoolClass_Id(20L);
    }

    @Test
    void parentCanReadPublishedLessonsInLinkedChildClasses() {
        User parent = user(41L, Role.PARENT);
        User student = user(31L, Role.STUDENT);
        ParentStudent link = new ParentStudent();
        link.setParent(parent);
        link.setStudent(student);
        StudentClass enrollment = new StudentClass();
        enrollment.setSchoolClass(schoolClass(20L, user(11L, Role.TEACHER)));
        Lesson published = lesson(1L, enrollment.getSchoolClass(), "PUBLISHED");
        when(parentStudentRepository.findByParent_Id(41L)).thenReturn(List.of(link));
        when(studentClassRepository.findByStudent_Id(31L)).thenReturn(List.of(enrollment));
        when(repository.findBySchoolClass_IdIn(List.of(20L))).thenReturn(List.of(published));

        assertEquals(List.of(published), service.getAllLessons(parent, null));
    }

    @Test
    void teacherCannotDeleteAnotherTeachersLesson() {
        User teacher = user(11L, Role.TEACHER);
        Lesson lesson = lesson(1L, schoolClass(20L, user(12L, Role.TEACHER)), "PUBLISHED");
        when(repository.findById(1L)).thenReturn(Optional.of(lesson));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class, () -> service.deleteLesson(teacher, 1L));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(repository, never()).delete(any(Lesson.class));
    }

    private Lesson lesson(Long id, SchoolClass schoolClass, String status) {
        Lesson lesson = new Lesson();
        lesson.setId(id);
        lesson.setSchoolClass(schoolClass);
        lesson.setTitle("Lesson " + id);
        lesson.setStatus(status);
        return lesson;
    }

    private SchoolClass schoolClass(Long id, User teacher) {
        SchoolClass schoolClass = new SchoolClass();
        schoolClass.setId(id);
        schoolClass.setTeacher(teacher);
        return schoolClass;
    }

    private User user(Long id, Role role) {
        User user = new User();
        user.setId(id);
        user.setRole(role);
        return user;
    }
}
