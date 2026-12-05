package com.it342g02.edubridge.edubridge.service;

import java.util.List;
import java.time.LocalDate;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.SchoolClassRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;
import com.it342g02.edubridge.edubridge.repository.UserRepository;

@Service
public class StudentClassService {
    private final StudentClassRepository repository;
    private final SchoolClassRepository schoolClassRepository;
    private final UserRepository userRepository;
    private final ParentStudentRepository parentStudentRepository;

    public StudentClassService(StudentClassRepository repository,
                               SchoolClassRepository schoolClassRepository,
                               UserRepository userRepository,
                               ParentStudentRepository parentStudentRepository) {
        this.repository = repository;
        this.schoolClassRepository = schoolClassRepository;
        this.userRepository = userRepository;
        this.parentStudentRepository = parentStudentRepository;
    }

    // Create
    public StudentClass createStudentClass(User actor, StudentClass studentClass) {
        requireTeacher(actor);
        Long classId = studentClass.getSchoolClass() == null ? null : studentClass.getSchoolClass().getId();
        Long studentId = studentClass.getStudent() == null ? null : studentClass.getStudent().getId();
        if (classId == null || studentId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Class and student are required.");
        }

        SchoolClass schoolClass = ownedClass(actor, classId);
        User student = userRepository.findById(studentId)
                .filter(candidate -> candidate.getRole() == Role.STUDENT)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Student account not found."));
        if (repository.existsByStudent_IdAndSchoolClass_Id(studentId, classId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Student is already enrolled in this class.");
        }

        studentClass.setId(null);
        studentClass.setSchoolClass(schoolClass);
        studentClass.setStudent(student);
        if (studentClass.getEnrollmentDate() == null) {
            studentClass.setEnrollmentDate(LocalDate.now());
        }
        return repository.save(studentClass);
    }

    // Read
    public StudentClass getStudentClassById(User actor, Long id) {
        return repository.findById(id).filter(enrollment -> canRead(actor, enrollment)).orElse(null);
    }

    public List<StudentClass> getAllStudentClasses(User actor, Long classId, Long studentId) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        }

        if (actor.getRole() == Role.TEACHER) {
            if (classId != null) {
                ownedClass(actor, classId);
                return repository.findBySchoolClass_Id(classId);
            }
            if (studentId != null) {
                return repository.findBySchoolClass_Teacher_IdAndStudent_Id(actor.getId(), studentId);
            }
            return repository.findBySchoolClass_Teacher_Id(actor.getId());
        }

        if (actor.getRole() == Role.STUDENT) {
            if (studentId != null && !studentId.equals(actor.getId())) {
                return List.of();
            }
            return classId == null
                    ? repository.findByStudent_Id(actor.getId())
                    : repository.findByStudent_IdAndSchoolClass_Id(actor.getId(), classId);
        }

        if (actor.getRole() == Role.PARENT) {
            if (studentId != null) {
                if (!parentStudentRepository.existsByParent_IdAndStudent_Id(actor.getId(), studentId)) {
                    return List.of();
                }
                return classId == null
                        ? repository.findByStudent_Id(studentId)
                        : repository.findByStudent_IdAndSchoolClass_Id(studentId, classId);
            }

            return parentStudentRepository.findByParent_Id(actor.getId()).stream()
                    .map(link -> link.getStudent().getId())
                    .distinct()
                    .flatMap(linkedStudentId -> (classId == null
                            ? repository.findByStudent_Id(linkedStudentId)
                            : repository.findByStudent_IdAndSchoolClass_Id(linkedStudentId, classId)).stream())
                    .toList();
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot view class enrollments.");
    }

    // Update
    public StudentClass updateStudentClass(User actor, Long id, StudentClass studentClass) {
        requireTeacher(actor);
        return repository.findById(id).map(existing -> {
            ownedClass(actor, existing.getSchoolClass().getId());
            existing.setEnrollmentDate(studentClass.getEnrollmentDate());
            return repository.save(existing);
        }).orElse(null);
    }

    // Delete
    public boolean deleteStudentClass(User actor, Long id) {
        requireTeacher(actor);
        return repository.findById(id).map(existing -> {
            ownedClass(actor, existing.getSchoolClass().getId());
            repository.delete(existing);
            return true;
        }).orElse(false);
    }

    private boolean canRead(User actor, StudentClass enrollment) {
        if (actor == null) return false;
        if (actor.getRole() == Role.STUDENT) {
            return enrollment.getStudent() != null
                    && actor.getId().equals(enrollment.getStudent().getId());
        }
        if (actor.getRole() == Role.PARENT) {
            return enrollment.getStudent() != null
                    && parentStudentRepository.existsByParent_IdAndStudent_Id(
                            actor.getId(), enrollment.getStudent().getId());
        }
        return actor.getRole() == Role.TEACHER
                && enrollment.getSchoolClass() != null
                && enrollment.getSchoolClass().getTeacher() != null
                && actor.getId().equals(enrollment.getSchoolClass().getTeacher().getId());
    }

    private SchoolClass ownedClass(User actor, Long classId) {
        return schoolClassRepository.findById(classId)
                .filter(schoolClass -> schoolClass.getTeacher() != null
                        && actor.getId().equals(schoolClass.getTeacher().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Class not found."));
    }

    private void requireTeacher(User actor) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can manage enrollments.");
        }
    }
}
