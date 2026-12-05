package com.it342g02.edubridge.edubridge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Lesson;
import com.it342g02.edubridge.edubridge.entity.LessonProgress;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.LessonProgressRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;

class LessonProgressServiceTest {
    private final LessonProgressRepository repository = mock(LessonProgressRepository.class);
    private final LessonService lessonService = mock(LessonService.class);
    private final ParentStudentRepository parentStudentRepository = mock(ParentStudentRepository.class);
    private final LessonProgressService service =
            new LessonProgressService(repository, lessonService, parentStudentRepository);

    @Test
    void completionUsesAuthenticatedStudentAndLesson() {
        User student = user(31L, Role.STUDENT);
        Lesson lesson = new Lesson();
        lesson.setId(7L);
        LessonProgress request = new LessonProgress();
        request.setLesson(lesson);
        request.setStudent(user(32L, Role.STUDENT));
        when(lessonService.requireReadableLesson(student, 7L)).thenReturn(lesson);
        when(repository.findByLesson_IdAndStudent_Id(7L, 31L)).thenReturn(List.of());
        when(repository.save(any(LessonProgress.class))).thenAnswer(invocation -> invocation.getArgument(0));

        LessonProgress created = service.createLessonProgress(student, request);

        assertSame(student, created.getStudent());
        assertSame(lesson, created.getLesson());
        assertEquals("COMPLETED", created.getStatus());
        verify(repository).save(request);
    }

    @Test
    void nonStudentCannotCompleteLesson() {
        User teacher = user(11L, Role.TEACHER);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createLessonProgress(teacher, new LessonProgress()));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    private User user(Long id, Role role) {
        User user = new User();
        user.setId(id);
        user.setRole(role);
        return user;
    }
}
