package com.it342g02.edubridge.edubridge.service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Homework;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.HomeworkRepository;
import com.it342g02.edubridge.edubridge.repository.HomeworkSubmissionRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

@Service
public class HomeworkService {
    private static final int MAX_TITLE_LENGTH = 255;
    private static final int MAX_DESCRIPTION_LENGTH = 16_000;

    private final HomeworkRepository repository;
    private final HomeworkSubmissionRepository submissionRepository;
    private final SchoolClassService schoolClassService;
    private final StudentClassRepository studentClassRepository;
    private final ParentStudentRepository parentStudentRepository;

    public HomeworkService(HomeworkRepository repository,
                           HomeworkSubmissionRepository submissionRepository,
                           SchoolClassService schoolClassService,
                           StudentClassRepository studentClassRepository,
                           ParentStudentRepository parentStudentRepository) {
        this.repository = repository;
        this.submissionRepository = submissionRepository;
        this.schoolClassService = schoolClassService;
        this.studentClassRepository = studentClassRepository;
        this.parentStudentRepository = parentStudentRepository;
    }

    @Transactional
    public Homework createHomework(User actor, Homework homework) {
        requireTeacher(actor);
        if (homework == null || homework.getSchoolClass() == null || homework.getSchoolClass().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A class is required.");
        }
        validateAssignment(homework);
        homework.setSchoolClass(schoolClassService.requireOwnedClassForUpdate(actor, homework.getSchoolClass().getId()));
        homework.setTitle(homework.getTitle().trim());
        homework.setDescription(homework.getDescription().trim());
        homework.setId(null);
        homework.setStatus("ASSIGNED");
        List<Homework> matchingAssignments =
                repository.findBySchoolClass_IdAndTitleAndDescriptionAndDueDateOrderByIdAsc(
                        homework.getSchoolClass().getId(),
                        homework.getTitle(),
                        homework.getDescription(),
                        homework.getDueDate());
        if (!matchingAssignments.isEmpty()) {
            return matchingAssignments.get(0);
        }
        return repository.save(homework);
    }

    public Homework getHomeworkById(User actor, Long id) {
        return repository.findById(id).filter(homework -> canReadHomework(actor, homework)).orElse(null);
    }

    public List<Homework> getAllHomework(User actor, Long classId) {
        requireAuthenticated(actor);
        if (actor.getRole() == Role.TEACHER) {
            if (classId != null) {
                schoolClassService.requireOwnedClass(actor, classId);
                return repository.findBySchoolClass_Id(classId);
            }
            return repository.findBySchoolClass_Teacher_Id(actor.getId());
        }

        List<Long> visibleClassIds = visibleClassIds(actor);
        if (classId != null && !visibleClassIds.contains(classId)) {
            return List.of();
        }
        if (classId != null) {
            visibleClassIds = List.of(classId);
        }
        if (visibleClassIds.isEmpty()) {
            return List.of();
        }
        return repository.findBySchoolClass_IdInAndStatus(visibleClassIds, "ASSIGNED");
    }

    public Homework updateHomework(User actor, Long id, Homework changes) {
        requireTeacher(actor);
        Homework existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        schoolClassService.requireOwnedClass(actor, existing.getSchoolClass().getId());
        if (changes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Homework details are required.");
        }
        Long classId = changes.getSchoolClass() == null || changes.getSchoolClass().getId() == null
                ? existing.getSchoolClass().getId()
                : changes.getSchoolClass().getId();
        schoolClassService.requireOwnedClass(actor, classId);
        validateAssignment(changes);
        existing.setSchoolClass(schoolClassService.requireOwnedClass(actor, classId));
        existing.setTitle(changes.getTitle().trim());
        existing.setDescription(changes.getDescription().trim());
        existing.setDueDate(changes.getDueDate());
        existing.setStatus("ASSIGNED");
        return repository.save(existing);
    }

    @Transactional
    public boolean deleteHomework(User actor, Long id) {
        requireTeacher(actor);
        Homework existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return false;
        }
        schoolClassService.requireOwnedClass(actor, existing.getSchoolClass().getId());
        submissionRepository.deleteByHomework_Id(id);
        repository.delete(existing);
        return true;
    }

    public Homework requireReadableHomework(User actor, Long id) {
        Homework homework = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Homework not found."));
        if (!canReadHomework(actor, homework)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Homework not found.");
        }
        return homework;
    }

    public Homework requireReadableHomeworkForSubmission(User actor, Long id) {
        Homework homework = repository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Homework not found."));
        if (!canReadHomework(actor, homework)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Homework not found.");
        }
        return homework;
    }

    public Homework requireOwnedHomework(User actor, Long id) {
        requireTeacher(actor);
        Homework homework = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Homework not found."));
        schoolClassService.requireOwnedClass(actor, homework.getSchoolClass().getId());
        return homework;
    }

    public boolean canStudentReadHomework(Homework homework, Long studentId) {
        return homework != null
                && homework.getSchoolClass() != null
                && "ASSIGNED".equalsIgnoreCase(homework.getStatus())
                && studentClassRepository.existsByStudent_IdAndSchoolClass_Id(
                        studentId, homework.getSchoolClass().getId());
    }

    private boolean canReadHomework(User actor, Homework homework) {
        if (actor == null || homework == null || homework.getSchoolClass() == null) {
            return false;
        }
        if (actor.getRole() == Role.TEACHER) {
            return homework.getSchoolClass().getTeacher() != null
                    && Objects.equals(actor.getId(), homework.getSchoolClass().getTeacher().getId());
        }
        if (actor.getRole() == Role.STUDENT) {
            return canStudentReadHomework(homework, actor.getId());
        }
        if (actor.getRole() == Role.PARENT && "ASSIGNED".equalsIgnoreCase(homework.getStatus())) {
            return parentStudentRepository.findByParent_Id(actor.getId()).stream()
                    .map(ParentStudent::getStudent)
                    .filter(Objects::nonNull)
                    .map(User::getId)
                    .anyMatch(studentId -> canStudentReadHomework(homework, studentId));
        }
        return false;
    }

    private List<Long> visibleClassIds(User actor) {
        if (actor.getRole() == Role.STUDENT) {
            return studentClassRepository.findByStudent_Id(actor.getId()).stream()
                    .map(StudentClass::getSchoolClass)
                    .filter(Objects::nonNull)
                    .map(schoolClass -> schoolClass.getId())
                    .filter(Objects::nonNull)
                    .distinct()
                    .toList();
        }
        if (actor.getRole() == Role.PARENT) {
            List<Long> linkedStudentIds = parentStudentRepository.findByParent_Id(actor.getId()).stream()
                    .map(ParentStudent::getStudent)
                    .filter(Objects::nonNull)
                    .map(User::getId)
                    .filter(Objects::nonNull)
                    .distinct()
                    .toList();
            List<Long> classIds = new ArrayList<>();
            linkedStudentIds.forEach(studentId -> studentClassRepository.findByStudent_Id(studentId).stream()
                    .map(StudentClass::getSchoolClass)
                    .filter(Objects::nonNull)
                    .map(schoolClass -> schoolClass.getId())
                    .filter(Objects::nonNull)
                    .forEach(classIds::add));
            return classIds.stream().distinct().toList();
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot view homework.");
    }

    private void validateAssignment(Homework homework) {
        if (homework.getTitle() == null || homework.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A homework title is required.");
        }
        if (homework.getTitle().trim().length() > MAX_TITLE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The homework title cannot exceed 255 characters.");
        }
        if (homework.getDescription() == null || homework.getDescription().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Homework instructions are required.");
        }
        if (homework.getDescription().trim().length() > MAX_DESCRIPTION_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Homework instructions cannot exceed 16000 characters.");
        }
        if (homework.getDueDate() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A due date is required.");
        }
        if (!homework.getDueDate().isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The due date and time must be in the future.");
        }
    }

    private void requireAuthenticated(User actor) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        }
    }

    private void requireTeacher(User actor) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can manage homework.");
        }
    }
}
