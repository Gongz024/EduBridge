package com.it342g02.edubridge.edubridge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.LearningMaterial;
import com.it342g02.edubridge.edubridge.entity.Lesson;
import com.it342g02.edubridge.edubridge.repository.LearningMaterialRepository;

class LearningMaterialServiceTest {
    private final LearningMaterialRepository repository = mock(LearningMaterialRepository.class);
    private final LessonService lessonService = mock(LessonService.class);
    private final LearningMaterialService service = new LearningMaterialService(repository, lessonService);

    @Test
    void createAttachesMaterialToTeachersOwnedLesson() {
        LearningMaterial material = new LearningMaterial();
        material.setId(99L);
        material.setLesson(lesson(7L));
        material.setMaterialName("Practice sheet");
        material.setMaterialType("Worksheet");
        material.setFileUrl("https://example.com/practice");
        when(lessonService.requireOwnedLesson(any(), org.mockito.ArgumentMatchers.eq(7L)))
                .thenReturn(lesson(7L));
        when(repository.save(any(LearningMaterial.class))).thenAnswer(invocation -> invocation.getArgument(0));

        LearningMaterial created = service.createLearningMaterial(null, material);

        assertNull(created.getId());
        assertEquals(7L, created.getLesson().getId());
    }

    @Test
    void rejectsNonHttpResourceLinks() {
        LearningMaterial material = new LearningMaterial();
        material.setLesson(lesson(7L));
        material.setMaterialName("Unsafe link");
        material.setMaterialType("Link");
        material.setFileUrl("javascript:alert(1)");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class, () -> service.createLearningMaterial(null, material));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verify(repository, never()).save(any(LearningMaterial.class));
    }

    private Lesson lesson(Long id) {
        Lesson lesson = new Lesson();
        lesson.setId(id);
        return lesson;
    }
}
