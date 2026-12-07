package com.it342g02.edubridge.edubridge.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.SchoolClassRepository;

@Service
public class SchoolClassService {
    private final SchoolClassRepository repository;

    public SchoolClassService(SchoolClassRepository repository) {
        this.repository = repository;
    }

    // Create
    public SchoolClass createSchoolClass(User actor, SchoolClass schoolClass) {
        requireTeacher(actor);
        if (schoolClass.getClassName() == null || schoolClass.getClassName().isBlank()
                || schoolClass.getSchoolYear() == null || schoolClass.getSchoolYear().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Class name and school year are required.");
        }
        schoolClass.setId(null);
        schoolClass.setTeacher(actor);
        return repository.save(schoolClass);
    }

    // Read
    public SchoolClass getSchoolClassById(User actor, Long id) {
        requireTeacher(actor);
        return repository.findById(id)
                .filter(schoolClass -> isOwnedBy(schoolClass, actor))
                .orElse(null);
    }

    public List<SchoolClass> getAllSchoolClasses(User actor, Long teacherId) {
        requireTeacher(actor);
        if (teacherId != null && !teacherId.equals(actor.getId())) {
            return List.of();
        }
        return repository.findByTeacher_Id(actor.getId());
    }

    /** Every class, for a student choosing one to ask to join. */
    public List<SchoolClass> getCatalog(User actor) {
        if (actor == null || actor.getRole() != Role.STUDENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only students can browse classes to join.");
        }
        return repository.findAll();
    }

    // Update
    public SchoolClass updateSchoolClass(User actor, Long id, SchoolClass schoolClass) {
        requireTeacher(actor);
        return repository.findById(id).map(existing -> {
            requireOwner(existing, actor);
            if (schoolClass.getClassName() == null || schoolClass.getClassName().isBlank()
                    || schoolClass.getSchoolYear() == null || schoolClass.getSchoolYear().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Class name and school year are required.");
            }
            schoolClass.setId(id);
            schoolClass.setTeacher(actor);
            if (schoolClass.getCreatedAt() == null) schoolClass.setCreatedAt(existing.getCreatedAt());
            return repository.save(schoolClass);
        }).orElse(null);
    }

    // Delete
    public boolean deleteSchoolClass(User actor, Long id) {
        requireTeacher(actor);
        return repository.findById(id).map(existing -> {
            requireOwner(existing, actor);
            repository.delete(existing);
            return true;
        }).orElse(false);
    }

    public SchoolClass requireOwnedClass(User actor, Long classId) {
        requireTeacher(actor);
        return repository.findById(classId)
                .filter(schoolClass -> isOwnedBy(schoolClass, actor))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Class not found."));
    }

    public SchoolClass requireOwnedClassForUpdate(User actor, Long classId) {
        requireTeacher(actor);
        return repository.findByIdForUpdate(classId)
                .filter(schoolClass -> isOwnedBy(schoolClass, actor))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Class not found."));
    }

    private void requireTeacher(User actor) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can manage classes.");
        }
    }

    private void requireOwner(SchoolClass schoolClass, User actor) {
        if (!isOwnedBy(schoolClass, actor)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Class not found.");
        }
    }

    private boolean isOwnedBy(SchoolClass schoolClass, User actor) {
        return schoolClass.getTeacher() != null
                && schoolClass.getTeacher().getId() != null
                && schoolClass.getTeacher().getId().equals(actor.getId());
    }
}
