package com.it342g02.edubridge.edubridge.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Grade;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.GradeRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

@Service
public class GradeService {
    private static final int MAX_TEXT_LENGTH = 255;
    private static final int MAX_INTEGER_DIGITS = 4;
    private static final int MAX_DECIMAL_PLACES = 2;

    private final GradeRepository repository;
    private final StudentClassRepository studentClassRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final SchoolClassService schoolClassService;

    public GradeService(GradeRepository repository,
                        StudentClassRepository studentClassRepository,
                        ParentStudentRepository parentStudentRepository,
                        SchoolClassService schoolClassService) {
        this.repository = repository;
        this.studentClassRepository = studentClassRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.schoolClassService = schoolClassService;
    }

    @Transactional
    public Grade createGrade(User actor, Grade grade) {
        requireTeacher(actor);
        if (grade == null || grade.getStudentClass() == null || grade.getStudentClass().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A class enrollment is required.");
        }
        validate(grade);
        StudentClass enrollment = requireOwnedEnrollment(actor, grade.getStudentClass().getId());
        grade.setId(null);
        grade.setStudentClass(enrollment);
        grade.setAssessmentName(grade.getAssessmentName().trim());
        grade.setRemarks(trimToNull(grade.getRemarks()));
        return repository.save(grade);
    }

    @Transactional(readOnly = true)
    public Grade getGradeById(User actor, Long id) {
        return repository.findById(id)
                .filter(grade -> canRead(actor, grade))
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<Grade> getAllGrades(User actor, Long studentClassId) {
        requireAuthenticated(actor);
        if (studentClassId != null) {
            StudentClass enrollment = studentClassRepository.findById(studentClassId).orElse(null);
            if (enrollment == null || !canReadEnrollment(actor, enrollment)) {
                return List.of();
            }
            return repository.findByStudentClass_Id(studentClassId);
        }

        return switch (actor.getRole()) {
            case TEACHER -> repository.findByStudentClass_SchoolClass_Teacher_Id(actor.getId());
            case STUDENT -> repository.findByStudentClass_Student_Id(actor.getId());
            case PARENT -> {
                List<Long> studentIds = parentStudentRepository.findByParent_Id(actor.getId()).stream()
                        .map(ParentStudent::getStudent)
                        .filter(Objects::nonNull)
                        .map(User::getId)
                        .filter(Objects::nonNull)
                        .distinct()
                        .toList();
                yield studentIds.isEmpty()
                        ? List.of()
                        : repository.findByStudentClass_Student_IdIn(studentIds);
            }
        };
    }

    @Transactional
    public Grade updateGrade(User actor, Long id, Grade changes) {
        requireTeacher(actor);
        Grade existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        requireOwnedEnrollment(actor, existing.getStudentClass().getId());
        if (changes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Grade details are required.");
        }
        validate(changes);

        Long enrollmentId = changes.getStudentClass() == null || changes.getStudentClass().getId() == null
                ? existing.getStudentClass().getId()
                : changes.getStudentClass().getId();
        existing.setStudentClass(requireOwnedEnrollment(actor, enrollmentId));
        existing.setAssessmentName(changes.getAssessmentName().trim());
        existing.setScore(changes.getScore());
        existing.setMaxScore(changes.getMaxScore());
        existing.setGradeDate(changes.getGradeDate());
        existing.setRemarks(trimToNull(changes.getRemarks()));
        return repository.save(existing);
    }

    @Transactional
    public boolean deleteGrade(User actor, Long id) {
        requireTeacher(actor);
        Grade existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return false;
        }
        requireOwnedEnrollment(actor, existing.getStudentClass().getId());
        repository.delete(existing);
        return true;
    }

    private boolean canRead(User actor, Grade grade) {
        return actor != null
                && grade != null
                && grade.getStudentClass() != null
                && canReadEnrollment(actor, grade.getStudentClass());
    }

    private boolean canReadEnrollment(User actor, StudentClass enrollment) {
        if (actor.getRole() == Role.TEACHER) {
            return enrollment.getSchoolClass() != null
                    && enrollment.getSchoolClass().getTeacher() != null
                    && Objects.equals(actor.getId(), enrollment.getSchoolClass().getTeacher().getId());
        }
        if (enrollment.getStudent() == null) {
            return false;
        }
        Long studentId = enrollment.getStudent().getId();
        if (actor.getRole() == Role.STUDENT) {
            return Objects.equals(actor.getId(), studentId);
        }
        return actor.getRole() == Role.PARENT
                && parentStudentRepository.existsByParent_IdAndStudent_Id(actor.getId(), studentId);
    }

    private StudentClass requireOwnedEnrollment(User actor, Long enrollmentId) {
        StudentClass enrollment = studentClassRepository.findById(enrollmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Class enrollment not found."));
        if (enrollment.getSchoolClass() == null || enrollment.getSchoolClass().getId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Class enrollment not found.");
        }
        schoolClassService.requireOwnedClass(actor, enrollment.getSchoolClass().getId());
        return enrollment;
    }

    private void validate(Grade grade) {
        if (grade.getAssessmentName() == null || grade.getAssessmentName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "An assessment name is required.");
        }
        if (grade.getAssessmentName().trim().length() > MAX_TEXT_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Assessment name cannot exceed 255 characters.");
        }
        if (grade.getGradeDate() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A grade date is required.");
        }
        validateScore(grade.getScore(), "Score");
        validateScore(grade.getMaxScore(), "Maximum score");
        if (grade.getMaxScore() != null && grade.getMaxScore().signum() == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Maximum score must be greater than zero.");
        }
        if (grade.getScore() != null && grade.getMaxScore() != null
                && grade.getScore().compareTo(grade.getMaxScore()) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Score cannot exceed the maximum score.");
        }
        if (grade.getRemarks() != null && grade.getRemarks().length() > MAX_TEXT_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Grade remarks cannot exceed 255 characters.");
        }
    }

    private void validateScore(BigDecimal value, String fieldName) {
        if (value == null) {
            return;
        }
        if (value.signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldName + " cannot be negative.");
        }
        BigDecimal normalized = value.stripTrailingZeros();
        int decimalPlaces = Math.max(normalized.scale(), 0);
        int integerDigits = Math.max(normalized.precision() - normalized.scale(), 0);
        if (decimalPlaces > MAX_DECIMAL_PLACES || integerDigits > MAX_INTEGER_DIGITS) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    fieldName + " must fit the existing DECIMAL(6,2) field.");
        }
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private void requireAuthenticated(User actor) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        }
    }

    private void requireTeacher(User actor) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can manage grades.");
        }
    }
}
