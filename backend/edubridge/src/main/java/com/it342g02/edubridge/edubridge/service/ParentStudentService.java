package com.it342g02.edubridge.edubridge.service;

import java.util.List;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;
import com.it342g02.edubridge.edubridge.repository.UserRepository;

@Service
public class ParentStudentService {
    private final ParentStudentRepository repository;
    private final UserRepository userRepository;
    private final StudentClassRepository studentClassRepository;

    public ParentStudentService(ParentStudentRepository repository,
                                UserRepository userRepository,
                                StudentClassRepository studentClassRepository) {
        this.repository = repository;
        this.userRepository = userRepository;
        this.studentClassRepository = studentClassRepository;
    }

    public ParentStudent createParentStudent(User actor, ParentStudent parentStudent) {
        requireTeacher(actor);
        if (parentStudent == null || parentStudent.getParent() == null || parentStudent.getParent().getId() == null
                || parentStudent.getStudent() == null || parentStudent.getStudent().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parent and student accounts are required.");
        }
        User parent = requireRole(parentStudent.getParent().getId(), Role.PARENT);
        User student = requireRole(parentStudent.getStudent().getId(), Role.STUDENT);
        requireOwnStudent(actor, student.getId());
        if (repository.existsByParent_IdAndStudent_Id(parent.getId(), student.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This child is already linked to that parent.");
        }
        parentStudent.setParent(parent);
        parentStudent.setStudent(student);
        parentStudent.setId(null);
        return repository.save(parentStudent);
    }

    public ParentStudent getParentStudentById(User actor, Long id) {
        return findAccessibleLink(actor, id);
    }

    public List<ParentStudent> getAllParentStudents(User actor, Long parentId, Long studentId) {
        requireParentOrTeacher(actor);
        if (actor.getRole() == Role.PARENT) {
            if (parentId != null && !Objects.equals(parentId, actor.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can view only your own child links.");
            }
            return repository.findByParent_Id(actor.getId()).stream()
                    .filter(link -> studentId == null || Objects.equals(link.getStudent().getId(), studentId))
                    .toList();
        }

        if (studentId != null) {
            requireOwnStudent(actor, studentId);
            return repository.findByStudent_Id(studentId);
        }
        List<ParentStudent> links = parentId == null
                ? repository.findAll()
                : repository.findByParent_Id(parentId);
        return links.stream().filter(link -> canTeacherAccess(actor, link)).toList();
    }

    public ParentStudent updateParentStudent(User actor, Long id, ParentStudent changes) {
        ParentStudent existing = findManageableLink(actor, id);
        if (existing == null) {
            return null;
        }
        if (changes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Relationship details are required.");
        }
        existing.setRelationshipType(changes.getRelationshipType());
        return repository.save(existing);
    }

    public boolean deleteParentStudent(User actor, Long id) {
        ParentStudent existing = findManageableLink(actor, id);
        if (existing == null) {
            return false;
        }
        repository.delete(existing);
        return true;
    }

    private ParentStudent findAccessibleLink(User actor, Long id) {
        ParentStudent link = repository.findById(id).orElse(null);
        if (link == null) {
            return null;
        }
        if ((actor != null && actor.getRole() == Role.PARENT
                    && Objects.equals(actor.getId(), link.getParent().getId()))
                || canTeacherAccess(actor, link)) {
            return link;
        }
        return null;
    }

    private ParentStudent findManageableLink(User actor, Long id) {
        return findAccessibleLink(actor, id);
    }

    private boolean canTeacherAccess(User actor, ParentStudent link) {
        return actor != null
                && actor.getRole() == Role.TEACHER
                && link.getStudent() != null
                && !studentClassRepository
                        .findBySchoolClass_Teacher_IdAndStudent_Id(actor.getId(), link.getStudent().getId()).isEmpty();
    }

    private void requireOwnStudent(User actor, Long studentId) {
        if (actor == null || actor.getRole() != Role.TEACHER
                || studentClassRepository.findBySchoolClass_Teacher_IdAndStudent_Id(actor.getId(), studentId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Student not found in your classes.");
        }
    }

    private User requireRole(Long id, Role role) {
        return userRepository.findById(id)
                .filter(user -> user.getRole() == role)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "The selected account does not have the required role."));
    }

    private void requireParentOrTeacher(User actor) {
        if (actor == null || (actor.getRole() != Role.PARENT && actor.getRole() != Role.TEACHER)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only parents and teachers can view child links.");
        }
    }

    private void requireTeacher(User actor) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can manage parent-child links.");
        }
    }
}
