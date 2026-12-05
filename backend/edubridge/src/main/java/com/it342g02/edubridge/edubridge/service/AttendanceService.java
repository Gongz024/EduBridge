package com.it342g02.edubridge.edubridge.service;

import java.util.List;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Attendance;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.AttendanceRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

@Service
public class AttendanceService {
    private static final int MAX_REMARKS_LENGTH = 255;

    private final AttendanceRepository repository;
    private final StudentClassRepository studentClassRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final SchoolClassService schoolClassService;

    public AttendanceService(AttendanceRepository repository,
                             StudentClassRepository studentClassRepository,
                             ParentStudentRepository parentStudentRepository,
                             SchoolClassService schoolClassService) {
        this.repository = repository;
        this.studentClassRepository = studentClassRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.schoolClassService = schoolClassService;
    }

    @Transactional
    public Attendance createAttendance(User actor, Attendance attendance) {
        requireTeacher(actor);
        if (attendance == null || attendance.getStudentClass() == null
                || attendance.getStudentClass().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A class enrollment is required.");
        }
        validate(attendance);

        StudentClass enrollment = requireOwnedEnrollmentForUpdate(
                actor, attendance.getStudentClass().getId());
        List<Attendance> existing = repository.findByStudentClass_IdAndAttendanceDateOrderByIdAsc(
                enrollment.getId(), attendance.getAttendanceDate());
        if (!existing.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Attendance is already recorded for this student on this date. Edit the existing record.");
        }

        attendance.setId(null);
        attendance.setStudentClass(enrollment);
        return repository.save(attendance);
    }

    @Transactional(readOnly = true)
    public Attendance getAttendanceById(User actor, Long id) {
        return repository.findById(id)
                .filter(attendance -> canRead(actor, attendance))
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<Attendance> getAllAttendance(User actor, Long studentClassId) {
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
    public Attendance updateAttendance(User actor, Long id, Attendance changes) {
        requireTeacher(actor);
        Attendance existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        requireOwnedEnrollment(actor, existing.getStudentClass().getId());
        if (changes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attendance details are required.");
        }
        validate(changes);

        Long enrollmentId = changes.getStudentClass() == null || changes.getStudentClass().getId() == null
                ? existing.getStudentClass().getId()
                : changes.getStudentClass().getId();
        StudentClass enrollment = requireOwnedEnrollmentForUpdate(actor, enrollmentId);
        List<Attendance> sameDayRecords = repository.findByStudentClass_IdAndAttendanceDateOrderByIdAsc(
                enrollmentId, changes.getAttendanceDate());
        if (sameDayRecords.stream().anyMatch(record -> !Objects.equals(record.getId(), existing.getId()))) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Attendance is already recorded for this student on this date.");
        }

        existing.setStudentClass(enrollment);
        existing.setAttendanceDate(changes.getAttendanceDate());
        existing.setAttendanceStatus(changes.getAttendanceStatus());
        existing.setRemarks(trimToNull(changes.getRemarks()));
        return repository.save(existing);
    }

    @Transactional
    public boolean deleteAttendance(User actor, Long id) {
        requireTeacher(actor);
        Attendance existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return false;
        }
        requireOwnedEnrollment(actor, existing.getStudentClass().getId());
        repository.delete(existing);
        return true;
    }

    private boolean canRead(User actor, Attendance attendance) {
        return actor != null
                && attendance != null
                && attendance.getStudentClass() != null
                && canReadEnrollment(actor, attendance.getStudentClass());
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
        requireOwnedClass(actor, enrollment);
        return enrollment;
    }

    private StudentClass requireOwnedEnrollmentForUpdate(User actor, Long enrollmentId) {
        StudentClass enrollment = studentClassRepository.findByIdForUpdate(enrollmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Class enrollment not found."));
        requireOwnedClass(actor, enrollment);
        return enrollment;
    }

    private void requireOwnedClass(User actor, StudentClass enrollment) {
        if (enrollment.getSchoolClass() == null || enrollment.getSchoolClass().getId() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Class enrollment not found.");
        }
        schoolClassService.requireOwnedClass(actor, enrollment.getSchoolClass().getId());
    }

    private void validate(Attendance attendance) {
        if (attendance.getAttendanceDate() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "An attendance date is required.");
        }
        if (attendance.getAttendanceStatus() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "An attendance status is required.");
        }
        if (attendance.getRemarks() != null && attendance.getRemarks().length() > MAX_REMARKS_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attendance remarks cannot exceed 255 characters.");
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
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can manage attendance.");
        }
    }
}
