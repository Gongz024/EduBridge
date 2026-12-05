package com.it342g02.edubridge.edubridge.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import com.it342g02.edubridge.edubridge.entity.LessonProgress;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.service.LessonProgressService;

class LessonProgressControllerTest {
    private final LessonProgressService service = mock(LessonProgressService.class);
    private final LessonProgressController controller = new LessonProgressController(service);
    private final User student = user(31L, Role.STUDENT);

    @Test
    void createReturnsCreatedAndPassesAuthenticatedStudent() {
        LessonProgress request = progress(7L);
        LessonProgress saved = progress(101L);
        when(service.createLessonProgress(student, request)).thenReturn(saved);

        ResponseEntity<LessonProgress> response = controller.createLessonProgress(student, request);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertSame(saved, response.getBody());
        verify(service).createLessonProgress(student, request);
    }

    @Test
    void getByIdReturnsNotFoundWhenProgressDoesNotExist() {
        when(service.getLessonProgressById(student, 101L)).thenReturn(null);

        ResponseEntity<LessonProgress> response = controller.getLessonProgressById(student, 101L);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertNull(response.getBody());
    }

    @Test
    void getByIdReturnsProgressWhenFound() {
        LessonProgress expected = progress(101L);
        when(service.getLessonProgressById(student, 101L)).thenReturn(expected);

        ResponseEntity<LessonProgress> response = controller.getLessonProgressById(student, 101L);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
    }

    @Test
    void listPassesLessonAndStudentFiltersWithAuthenticatedUser() {
        Long lessonId = 7L;
        Long studentId = student.getId();
        List<LessonProgress> expected = List.of(progress(101L));
        when(service.getAllLessonProgress(student, lessonId, studentId)).thenReturn(expected);

        List<LessonProgress> response = controller.getAllLessonProgress(student, lessonId, studentId);

        assertSame(expected, response);
        verify(service).getAllLessonProgress(student, lessonId, studentId);
    }

    @Test
    void updateReturnsNotFoundWhenProgressDoesNotExist() {
        LessonProgress request = progress(7L);
        when(service.updateLessonProgress(student, 101L, request)).thenReturn(null);

        ResponseEntity<LessonProgress> response = controller.updateLessonProgress(student, 101L, request);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertNull(response.getBody());
    }

    @Test
    void updateReturnsUpdatedProgressWhenFound() {
        LessonProgress request = progress(7L);
        LessonProgress updated = progress(101L);
        when(service.updateLessonProgress(student, 101L, request)).thenReturn(updated);

        ResponseEntity<LessonProgress> response = controller.updateLessonProgress(student, 101L, request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(updated, response.getBody());
    }

    @Test
    void deleteReturnsNoContentOnSuccessAndNotFoundWhenMissing() {
        when(service.deleteLessonProgress(student, 101L)).thenReturn(true);
        when(service.deleteLessonProgress(student, 102L)).thenReturn(false);

        ResponseEntity<Void> deleted = controller.deleteLessonProgress(student, 101L);
        ResponseEntity<Void> missing = controller.deleteLessonProgress(student, 102L);

        assertEquals(HttpStatus.NO_CONTENT, deleted.getStatusCode());
        assertNull(deleted.getBody());
        assertEquals(HttpStatus.NOT_FOUND, missing.getStatusCode());
        verify(service).deleteLessonProgress(student, 101L);
        verify(service).deleteLessonProgress(student, 102L);
    }

    private LessonProgress progress(Long id) {
        LessonProgress progress = new LessonProgress();
        progress.setId(id);
        progress.setStatus("COMPLETED");
        return progress;
    }

    private User user(Long id, Role role) {
        User user = new User();
        user.setId(id);
        user.setRole(role);
        return user;
    }
}
