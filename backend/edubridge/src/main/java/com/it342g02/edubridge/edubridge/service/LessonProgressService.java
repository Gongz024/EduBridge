package com.it342g02.edubridge.edubridge.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Lesson;
import com.it342g02.edubridge.edubridge.entity.LessonProgress;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.LessonProgressRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;

@Service
public class LessonProgressService {
    private final LessonProgressRepository repository;
    private final LessonService lessonService;
    private final ParentStudentRepository parentStudentRepository;

    public LessonProgressService(LessonProgressRepository repository,
                                 LessonService lessonService,
                                 ParentStudentRepository parentStudentRepository) {
        this.repository = repository;
        this.lessonService = lessonService;
        this.parentStudentRepository = parentStudentRepository;
    }

    public LessonProgress createLessonProgress(User actor, LessonProgress lessonProgress) {
        requireStudent(actor);
        if (lessonProgress == null || lessonProgress.getLesson() == null
                || lessonProgress.getLesson().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lesson is required.");
        }

        Lesson lesson = lessonService.requireReadableLesson(actor, lessonProgress.getLesson().getId());
        List<LessonProgress> existing = repository.findByLesson_IdAndStudent_Id(lesson.getId(), actor.getId());
        if (!existing.isEmpty()) {
            LessonProgress progress = existing.get(0);
            progress.setStatus("COMPLETED");
            progress.setCompletedAt(LocalDateTime.now());
            return repository.save(progress);
        }

        lessonProgress.setId(null);
        lessonProgress.setLesson(lesson);
        lessonProgress.setStudent(actor);
        lessonProgress.setStatus("COMPLETED");
        lessonProgress.setCompletedAt(LocalDateTime.now());
        return repository.save(lessonProgress);
    }

    public LessonProgress getLessonProgressById(User actor, Long id) {
        LessonProgress progress = repository.findById(id).orElse(null);
        if (progress == null || actor == null) {
            return null;
        }
        if (actor.getRole() == Role.TEACHER) {
            lessonService.requireOwnedLesson(actor, progress.getLesson().getId());
            return progress;
        }
        Long studentId = progress.getStudent().getId();
        if (actor.getRole() == Role.STUDENT && actor.getId().equals(studentId)) {
            lessonService.requireReadableLesson(actor, progress.getLesson().getId());
            return progress;
        }
        if (actor.getRole() == Role.PARENT
                && parentStudentRepository.existsByParent_IdAndStudent_Id(actor.getId(), studentId)) {
            lessonService.requireReadableLesson(actor, progress.getLesson().getId());
            return progress;
        }
        return null;
    }

    public List<LessonProgress> getAllLessonProgress(User actor, Long lessonId, Long studentId) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        }
        if (actor.getRole() == Role.TEACHER) {
            if (lessonId != null) {
                lessonService.requireOwnedLesson(actor, lessonId);
                return studentId == null
                        ? repository.findByLesson_Id(lessonId)
                        : repository.findByLesson_IdAndStudent_Id(lessonId, studentId);
            }
            return studentId == null
                    ? repository.findByLesson_SchoolClass_Teacher_Id(actor.getId())
                    : repository.findByLesson_SchoolClass_Teacher_IdAndStudent_Id(actor.getId(), studentId);
        }
        if (actor.getRole() == Role.STUDENT) {
            if (studentId != null && !studentId.equals(actor.getId())) {
                return List.of();
            }
            if (lessonId != null) {
                lessonService.requireReadableLesson(actor, lessonId);
                return repository.findByLesson_IdAndStudent_Id(lessonId, actor.getId());
            }
            Set<Long> visibleLessonIds = lessonService.getAllLessons(actor, null).stream()
                    .map(Lesson::getId)
                    .collect(java.util.stream.Collectors.toSet());
            return repository.findByStudent_Id(actor.getId()).stream()
                    .filter(progress -> visibleLessonIds.contains(progress.getLesson().getId()))
                    .toList();
        }
        if (actor.getRole() == Role.PARENT) {
            List<Long> linkedStudentIds = parentStudentRepository.findByParent_Id(actor.getId()).stream()
                    .map(link -> link.getStudent().getId())
                    .filter(linkedId -> linkedId != null)
                    .distinct()
                    .toList();
            if (studentId != null && !linkedStudentIds.contains(studentId)) {
                return List.of();
            }
            List<Long> targetStudentIds = studentId == null ? linkedStudentIds : List.of(studentId);
            if (lessonId != null) {
                lessonService.requireReadableLesson(actor, lessonId);
                return targetStudentIds.stream()
                        .flatMap(linkedId -> repository.findByLesson_IdAndStudent_Id(lessonId, linkedId).stream())
                        .toList();
            }
            Set<Long> visibleLessonIds = lessonService.getAllLessons(actor, null).stream()
                    .map(Lesson::getId)
                    .collect(java.util.stream.Collectors.toSet());
            return targetStudentIds.stream()
                    .flatMap(linkedId -> repository.findByStudent_Id(linkedId).stream())
                    .filter(progress -> visibleLessonIds.contains(progress.getLesson().getId()))
                    .toList();
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot view lesson progress.");
    }

    public LessonProgress updateLessonProgress(User actor, Long id, LessonProgress lessonProgress) {
        requireStudent(actor);
        LessonProgress existing = repository.findById(id).orElse(null);
        if (existing == null || !actor.getId().equals(existing.getStudent().getId())) {
            return null;
        }
        lessonService.requireReadableLesson(actor, existing.getLesson().getId());
        existing.setStatus("COMPLETED");
        if (existing.getCompletedAt() == null) {
            existing.setCompletedAt(LocalDateTime.now());
        }
        return repository.save(existing);
    }

    public boolean deleteLessonProgress(User actor, Long id) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can delete lesson progress.");
        }
        LessonProgress progress = repository.findById(id).orElse(null);
        if (progress == null) {
            return false;
        }
        lessonService.requireOwnedLesson(actor, progress.getLesson().getId());
        repository.delete(progress);
        return true;
    }

    private void requireStudent(User actor) {
        if (actor == null || actor.getRole() != Role.STUDENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only students can complete lessons.");
        }
    }
}
