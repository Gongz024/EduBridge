package com.it342g02.edubridge.edubridge.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Homework;
import com.it342g02.edubridge.edubridge.entity.HomeworkSubmission;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.HomeworkSubmissionRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

@Service
public class HomeworkSubmissionService {
    private final HomeworkSubmissionRepository repository;
    private final HomeworkService homeworkService;
    private final ParentStudentRepository parentStudentRepository;
    private final StudentClassRepository studentClassRepository;

    public HomeworkSubmissionService(HomeworkSubmissionRepository repository,
                                    HomeworkService homeworkService,
                                    ParentStudentRepository parentStudentRepository,
                                    StudentClassRepository studentClassRepository) {
        this.repository = repository;
        this.homeworkService = homeworkService;
        this.parentStudentRepository = parentStudentRepository;
        this.studentClassRepository = studentClassRepository;
    }

    @Transactional
    public HomeworkSubmission createHomeworkSubmission(User actor, HomeworkSubmission homeworkSubmission) {
        requireStudent(actor);
        if (homeworkSubmission == null || homeworkSubmission.getHomework() == null
                || homeworkSubmission.getHomework().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Homework is required.");
        }
        Homework homework = homeworkService.requireReadableHomeworkForSubmission(
                actor, homeworkSubmission.getHomework().getId());
        requireSubmissionContent(homeworkSubmission.getSubmissionContent());
        if (repository.existsByHomework_IdAndStudent_Id(homework.getId(), actor.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already submitted this homework.");
        }
        homeworkSubmission.setId(null);
        homeworkSubmission.setHomework(homework);
        homeworkSubmission.setStudent(actor);
        homeworkSubmission.setSubmissionContent(homeworkSubmission.getSubmissionContent().trim());
        homeworkSubmission.setSubmittedAt(LocalDateTime.now());
        homeworkSubmission.setStatus("SUBMITTED");
        homeworkSubmission.setScore(null);
        homeworkSubmission.setFeedback(null);
        return repository.save(homeworkSubmission);
    }

    public HomeworkSubmission getHomeworkSubmissionById(User actor, Long id) {
        return repository.findById(id).filter(submission -> canReadSubmission(actor, submission)).orElse(null);
    }

    public List<HomeworkSubmission> getAllHomeworkSubmissions(User actor, Long homeworkId, Long studentId) {
        requireAuthenticated(actor);
        if (actor.getRole() == Role.TEACHER) {
            if (homeworkId != null) {
                homeworkService.requireOwnedHomework(actor, homeworkId);
                return studentId == null
                        ? repository.findByHomework_Id(homeworkId)
                        : repository.findByHomework_IdAndStudent_Id(homeworkId, studentId);
            }
            return studentId == null
                    ? repository.findByHomework_SchoolClass_Teacher_Id(actor.getId())
                    : repository.findByStudent_IdAndHomework_SchoolClass_Teacher_Id(studentId, actor.getId());
        }

        if (actor.getRole() == Role.STUDENT) {
            if (studentId != null && !Objects.equals(studentId, actor.getId())) {
                return List.of();
            }
            if (homeworkId != null) {
                if (homeworkService.getHomeworkById(actor, homeworkId) == null) {
                    return List.of();
                }
                return repository.findByHomework_IdAndStudent_Id(homeworkId, actor.getId());
            }
            return repository.findByStudent_Id(actor.getId()).stream()
                    .filter(submission -> homeworkService.canStudentReadHomework(
                            submission.getHomework(), actor.getId()))
                    .toList();
        }

        if (actor.getRole() == Role.PARENT) {
            Set<Long> linkedStudentIds = parentStudentRepository.findByParent_Id(actor.getId()).stream()
                    .map(ParentStudent::getStudent)
                    .filter(Objects::nonNull)
                    .map(User::getId)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toSet());
            if (studentId != null && !linkedStudentIds.contains(studentId)) {
                return List.of();
            }
            List<Long> targetStudentIds = studentId == null
                    ? linkedStudentIds.stream().toList()
                    : List.of(studentId);
            if (homeworkId != null && homeworkService.getHomeworkById(actor, homeworkId) == null) {
                return List.of();
            }
            return targetStudentIds.stream()
                    .flatMap(targetId -> (homeworkId == null
                            ? repository.findByStudent_Id(targetId)
                            : repository.findByHomework_IdAndStudent_Id(homeworkId, targetId)).stream())
                    .filter(submission -> homeworkService.canStudentReadHomework(
                            submission.getHomework(), submission.getStudent().getId()))
                    .toList();
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot view homework submissions.");
    }

    public HomeworkSubmission updateHomeworkSubmission(User actor, Long id, HomeworkSubmission changes) {
        requireAuthenticated(actor);
        HomeworkSubmission existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        if (changes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Submission details are required.");
        }

        if (actor.getRole() == Role.STUDENT) {
            if (!Objects.equals(actor.getId(), existing.getStudent().getId())
                    || !homeworkService.canStudentReadHomework(existing.getHomework(), actor.getId())) {
                return null;
            }
            if ("GRADED".equalsIgnoreCase(existing.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Reviewed work cannot be edited.");
            }
            requireSubmissionContent(changes.getSubmissionContent());
            existing.setSubmissionContent(changes.getSubmissionContent().trim());
            existing.setSubmittedAt(LocalDateTime.now());
            existing.setStatus("SUBMITTED");
            return repository.save(existing);
        }

        if (actor.getRole() == Role.TEACHER) {
            homeworkService.requireOwnedHomework(actor, existing.getHomework().getId());
            if (!studentClassRepository.existsByStudent_IdAndSchoolClass_Id(
                    existing.getStudent().getId(), existing.getHomework().getSchoolClass().getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "The student is not enrolled in this class.");
            }
            validateScore(changes.getScore());
            if (changes.getScore() == null
                    && (changes.getFeedback() == null || changes.getFeedback().isBlank())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A score or feedback is required.");
            }
            existing.setScore(changes.getScore());
            existing.setFeedback(changes.getFeedback() == null ? null : changes.getFeedback().trim());
            existing.setStatus("GRADED");
            return repository.save(existing);
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the student or class teacher can update this submission.");
    }

    public boolean deleteHomeworkSubmission(User actor, Long id) {
        requireTeacher(actor);
        HomeworkSubmission submission = repository.findById(id).orElse(null);
        if (submission == null) {
            return false;
        }
        homeworkService.requireOwnedHomework(actor, submission.getHomework().getId());
        repository.delete(submission);
        return true;
    }

    private boolean canReadSubmission(User actor, HomeworkSubmission submission) {
        if (actor == null || submission == null || submission.getHomework() == null
                || submission.getStudent() == null) {
            return false;
        }
        if (actor.getRole() == Role.TEACHER) {
            return homeworkService.getHomeworkById(actor, submission.getHomework().getId()) != null;
        }
        if (actor.getRole() == Role.STUDENT) {
            return Objects.equals(actor.getId(), submission.getStudent().getId())
                    && homeworkService.canStudentReadHomework(submission.getHomework(), actor.getId());
        }
        if (actor.getRole() == Role.PARENT) {
            Long studentId = submission.getStudent().getId();
            return parentStudentRepository.existsByParent_IdAndStudent_Id(actor.getId(), studentId)
                    && homeworkService.canStudentReadHomework(submission.getHomework(), studentId);
        }
        return false;
    }

    private void validateScore(java.math.BigDecimal score) {
        if (score != null && (score.signum() < 0 || score.precision() > 6 || score.scale() > 2)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Score must be non-negative and have at most two decimal places.");
        }
    }

    private void requireSubmissionContent(String content) {
        if (content == null || content.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Submission work is required.");
        }
    }

    private void requireAuthenticated(User actor) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        }
    }

    private void requireStudent(User actor) {
        if (actor == null || actor.getRole() != Role.STUDENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only students can submit homework.");
        }
    }

    private void requireTeacher(User actor) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can delete submissions.");
        }
    }
}
