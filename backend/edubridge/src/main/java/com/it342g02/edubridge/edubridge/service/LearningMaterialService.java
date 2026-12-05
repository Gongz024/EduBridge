package com.it342g02.edubridge.edubridge.service;

import java.net.URI;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.LearningMaterial;
import com.it342g02.edubridge.edubridge.entity.Lesson;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.LearningMaterialRepository;

@Service
public class LearningMaterialService {
    private final LearningMaterialRepository repository;
    private final LessonService lessonService;

    public LearningMaterialService(LearningMaterialRepository repository, LessonService lessonService) {
        this.repository = repository;
        this.lessonService = lessonService;
    }

    public LearningMaterial createLearningMaterial(User actor, LearningMaterial learningMaterial) {
        validateMaterial(learningMaterial);
        Long lessonId = learningMaterial.getLesson().getId();
        Lesson lesson = lessonService.requireOwnedLesson(actor, lessonId);

        learningMaterial.setId(null);
        learningMaterial.setLesson(lesson);
        return repository.save(learningMaterial);
    }

    public LearningMaterial getLearningMaterialById(User actor, Long id) {
        LearningMaterial material = repository.findById(id).orElse(null);
        if (material == null) {
            return null;
        }
        lessonService.requireReadableLesson(actor, material.getLesson().getId());
        return material;
    }

    public List<LearningMaterial> getAllLearningMaterials(User actor, Long lessonId) {
        if (lessonId != null) {
            lessonService.requireReadableLesson(actor, lessonId);
            return repository.findByLesson_Id(lessonId);
        }
        List<Long> lessonIds = lessonService.getAllLessons(actor, null).stream()
                .map(Lesson::getId)
                .toList();
        return lessonIds.isEmpty() ? List.of() : repository.findByLesson_IdIn(lessonIds);
    }

    public LearningMaterial updateLearningMaterial(User actor, Long id, LearningMaterial learningMaterial) {
        validateMaterial(learningMaterial);
        LearningMaterial existing = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Learning material not found."));
        lessonService.requireOwnedLesson(actor, existing.getLesson().getId());

        Lesson lesson = existing.getLesson();
        if (learningMaterial.getLesson() != null && learningMaterial.getLesson().getId() != null) {
            lesson = lessonService.requireOwnedLesson(actor, learningMaterial.getLesson().getId());
        }
        learningMaterial.setId(id);
        learningMaterial.setLesson(lesson);
        learningMaterial.setCreatedAt(existing.getCreatedAt());
        return repository.save(learningMaterial);
    }

    public boolean deleteLearningMaterial(User actor, Long id) {
        LearningMaterial existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return false;
        }
        lessonService.requireOwnedLesson(actor, existing.getLesson().getId());
        repository.delete(existing);
        return true;
    }

    private void validateMaterial(LearningMaterial learningMaterial) {
        if (learningMaterial == null
                || learningMaterial.getLesson() == null
                || learningMaterial.getLesson().getId() == null
                || learningMaterial.getMaterialName() == null
                || learningMaterial.getMaterialName().isBlank()
                || learningMaterial.getMaterialType() == null
                || learningMaterial.getMaterialType().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Lesson, material name, and material type are required.");
        }
        String fileUrl = learningMaterial.getFileUrl();
        if (fileUrl != null && !fileUrl.isBlank()) {
            try {
                URI uri = URI.create(fileUrl.trim());
                String scheme = uri.getScheme();
                if ((!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme))
                        || uri.getHost() == null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Resource URL must use HTTP or HTTPS.");
                }
            } catch (IllegalArgumentException exception) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Resource URL is invalid.", exception);
            }
        }
    }
}
