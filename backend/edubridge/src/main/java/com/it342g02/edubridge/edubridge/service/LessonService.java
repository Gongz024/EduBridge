package com.it342g02.edubridge.edubridge.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Lesson;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.LearningMaterialRepository;
import com.it342g02.edubridge.edubridge.repository.LessonProgressRepository;
import com.it342g02.edubridge.edubridge.repository.LessonRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

@Service
public class LessonService {
    private static final String PUBLISHED = "PUBLISHED";

    private final LessonRepository repository;
    private final SchoolClassService schoolClassService;
    private final StudentClassRepository studentClassRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final LearningMaterialRepository learningMaterialRepository;
    private final LessonProgressRepository lessonProgressRepository;

    public LessonService(LessonRepository repository,
                         SchoolClassService schoolClassService,
                         StudentClassRepository studentClassRepository,
                         ParentStudentRepository parentStudentRepository,
                         LearningMaterialRepository learningMaterialRepository,
                         LessonProgressRepository lessonProgressRepository) {
        this.repository = repository;
        this.schoolClassService = schoolClassService;
        this.studentClassRepository = studentClassRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.learningMaterialRepository = learningMaterialRepository;
        this.lessonProgressRepository = lessonProgressRepository;
    }

    public Lesson createLesson(User actor, Lesson lesson) {
        requireTeacher(actor);
        validateLesson(lesson);
        Long classId = lesson.getSchoolClass().getId();
        SchoolClass schoolClass = schoolClassService.requireOwnedClass(actor, classId);

        lesson.setId(null);
        lesson.setSchoolClass(schoolClass);
        lesson.setStatus(PUBLISHED);
        if (lesson.getPublishedAt() == null) {
            lesson.setPublishedAt(LocalDateTime.now());
        }
        return repository.save(lesson);
    }

    public Lesson getLessonById(User actor, Long id) {
        return repository.findById(id).filter(lesson -> canRead(actor, lesson)).orElse(null);
    }

    public List<Lesson> getAllLessons(User actor, Long classId) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        }
        if (actor.getRole() == Role.TEACHER) {
            if (classId == null) {
                return repository.findBySchoolClass_Teacher_Id(actor.getId());
            }
            schoolClassService.requireOwnedClass(actor, classId);
            return repository.findBySchoolClass_Id(classId);
        }
        if (actor.getRole() == Role.STUDENT || actor.getRole() == Role.PARENT) {
            List<Long> enrolledClassIds = visibleClassIds(actor);
            if (classId != null && !enrolledClassIds.contains(classId)) {
                return List.of();
            }
            List<Long> visibleClassIds = classId == null ? enrolledClassIds : List.of(classId);
            if (visibleClassIds.isEmpty()) {
                return List.of();
            }
            return repository.findBySchoolClass_IdIn(visibleClassIds).stream()
                    .filter(this::isPublished)
                    .toList();
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot view lessons.");
    }

    public Lesson updateLesson(User actor, Long id, Lesson lesson) {
        requireTeacher(actor);
        validateLesson(lesson);
        Lesson existing = requireOwnedLesson(actor, id);

        SchoolClass schoolClass = existing.getSchoolClass();
        if (lesson.getSchoolClass().getId() != null) {
            schoolClass = schoolClassService.requireOwnedClass(actor, lesson.getSchoolClass().getId());
        }

        lesson.setId(id);
        lesson.setSchoolClass(schoolClass);
        lesson.setStatus(PUBLISHED);
        lesson.setPublishedAt(existing.getPublishedAt() == null ? LocalDateTime.now() : existing.getPublishedAt());
        return repository.save(lesson);
    }

    @Transactional
    public boolean deleteLesson(User actor, Long id) {
        requireTeacher(actor);
        Lesson lesson = repository.findById(id).orElse(null);
        if (lesson == null) {
            return false;
        }
        requireOwner(lesson, actor);
        learningMaterialRepository.deleteByLesson_Id(id);
        lessonProgressRepository.deleteByLesson_Id(id);
        repository.delete(lesson);
        return true;
    }

    public Lesson requireOwnedLesson(User actor, Long id) {
        requireTeacher(actor);
        Lesson lesson = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));
        requireOwner(lesson, actor);
        return lesson;
    }

    public Lesson requireReadableLesson(User actor, Long id) {
        return repository.findById(id)
                .filter(lesson -> canRead(actor, lesson))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found."));
    }

    private boolean canRead(User actor, Lesson lesson) {
        if (actor == null || lesson.getSchoolClass() == null || lesson.getSchoolClass().getId() == null) {
            return false;
        }
        if (actor.getRole() == Role.TEACHER) {
            return isOwnedBy(lesson, actor);
        }
        if (!isPublished(lesson)) {
            return false;
        }
        if (actor.getRole() == Role.STUDENT) {
            return studentClassRepository.existsByStudent_IdAndSchoolClass_Id(
                    actor.getId(), lesson.getSchoolClass().getId());
        }
        return actor.getRole() == Role.PARENT
                && parentStudentRepository.findByParent_Id(actor.getId()).stream()
                        .map(link -> link.getStudent().getId())
                        .filter(studentId -> studentId != null)
                        .anyMatch(studentId -> studentClassRepository
                                .existsByStudent_IdAndSchoolClass_Id(studentId, lesson.getSchoolClass().getId()));
    }

    private List<Long> visibleClassIds(User actor) {
        List<Long> studentIds = actor.getRole() == Role.STUDENT
                ? List.of(actor.getId())
                : parentStudentRepository.findByParent_Id(actor.getId()).stream()
                        .map(link -> link.getStudent().getId())
                        .filter(studentId -> studentId != null)
                        .distinct()
                        .toList();
        return studentIds.stream()
                .flatMap(studentId -> studentClassRepository.findByStudent_Id(studentId).stream())
                .map(StudentClass::getSchoolClass)
                .filter(schoolClass -> schoolClass != null && schoolClass.getId() != null)
                .map(SchoolClass::getId)
                .distinct()
                .toList();
    }

    private boolean isPublished(Lesson lesson) {
        return PUBLISHED.equalsIgnoreCase(lesson.getStatus());
    }

    private void validateLesson(Lesson lesson) {
        if (lesson == null || lesson.getSchoolClass() == null || lesson.getSchoolClass().getId() == null
                || lesson.getTitle() == null || lesson.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Class and lesson title are required.");
        }
    }

    private void requireTeacher(User actor) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can manage lessons.");
        }
    }

    private void requireOwner(Lesson lesson, User actor) {
        if (!isOwnedBy(lesson, actor)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Lesson not found.");
        }
    }

    private boolean isOwnedBy(Lesson lesson, User actor) {
        return lesson.getSchoolClass() != null
                && lesson.getSchoolClass().getTeacher() != null
                && actor.getId().equals(lesson.getSchoolClass().getTeacher().getId());
    }
}
