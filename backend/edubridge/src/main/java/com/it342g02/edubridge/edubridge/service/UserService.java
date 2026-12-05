package com.it342g02.edubridge.edubridge.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;
import com.it342g02.edubridge.edubridge.repository.UserRepository;

@Service
public class UserService {
    private static final int MIN_PASSWORD_LENGTH = 8;

    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final StudentClassRepository studentClassRepository;
    private final ParentStudentRepository parentStudentRepository;

    public UserService(UserRepository repository,
                       PasswordEncoder passwordEncoder,
                       StudentClassRepository studentClassRepository,
                       ParentStudentRepository parentStudentRepository) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.studentClassRepository = studentClassRepository;
        this.parentStudentRepository = parentStudentRepository;
    }

    public User createTeacherAccount(User user) {
        user.setRole(Role.TEACHER);
        return saveNewUser(user);
    }

    public User provisionUser(User actor, User user) {
        requireTeacher(actor);
        if (user == null || (user.getRole() != Role.STUDENT && user.getRole() != Role.PARENT)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Teachers can provision student or parent accounts only.");
        }
        return saveNewUser(user);
    }

    private User saveNewUser(User user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account details are required.");
        }
        requireText(user.getFirstName(), "First name");
        requireText(user.getLastName(), "Last name");
        requireText(user.getEmail(), "Email");
        String rawPassword = user.getPasswordHash();
        requireValidPassword(rawPassword);

        user.setEmail(normalizeEmail(user.getEmail()));
        if (user.getEmail() != null && repository.existsByEmail(user.getEmail())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already registered.");
        }

        user.setId(null);
        user.setFirstName(user.getFirstName().trim());
        user.setLastName(user.getLastName().trim());
        user.setCreatedAt(null);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        return repository.save(user);
    }

    public User getUserById(User actor, Long id) {
        User found = repository.findById(id).orElse(null);
        if (found == null || actor == null) {
            return null;
        }
        if (actor.getId().equals(id)
                || (actor.getRole() == Role.PARENT
                    && parentStudentRepository.existsByParent_IdAndStudent_Id(actor.getId(), id))
                || (actor.getRole() == Role.TEACHER
                    && found.getRole() == Role.STUDENT
                    && !studentClassRepository
                            .findBySchoolClass_Teacher_IdAndStudent_Id(actor.getId(), id).isEmpty())) {
            return found;
        }
        return null;
    }

    public List<User> getAllUsers(Role role) {
        if (role != null) {
            return repository.findByRole(role);
        }
        return repository.findAll();
    }

    public User updateUser(User actor, Long id, User changes) {
        if (actor == null || !actor.getId().equals(id)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can update only your own profile.");
        }
        User existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        if (changes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Profile details are required.");
        }
        requireText(changes.getFirstName(), "First name");
        requireText(changes.getLastName(), "Last name");
        existing.setFirstName(changes.getFirstName().trim());
        existing.setLastName(changes.getLastName().trim());
        existing.setPhoneNumber(changes.getPhoneNumber());
        existing.setPreferredLanguage(changes.getPreferredLanguage());
        return repository.save(existing);
    }

    public boolean deleteUser(User actor, Long id) {
        requireTeacher(actor);
        User user = repository.findById(id).orElse(null);
        if (user == null) {
            return false;
        }
        if (user.getRole() == Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Teacher accounts cannot be deleted here.");
        }
        boolean hasClassEnrollments = user.getRole() == Role.STUDENT
                && !studentClassRepository.findByStudent_Id(id).isEmpty();
        boolean hasParentLinks = parentStudentRepository.existsByParent_IdOrStudent_Id(id, id);
        if (hasClassEnrollments || hasParentLinks) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Remove this account's class and family links before deleting it.");
        }
        repository.delete(user);
        return true;
    }

    // Authentication
    public User authenticate(String email, String password) {
        String normalizedEmail = normalizeEmail(email);
        if (normalizedEmail == null || password == null) {
            return null;
        }
        return repository.findByEmail(normalizedEmail)
                .filter(user -> passwordEncoder.matches(password, user.getPasswordHash()))
                .orElse(null);
    }

    private void requireValidPassword(String rawPassword) {
        if (rawPassword == null || rawPassword.length() < MIN_PASSWORD_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Password must be at least " + MIN_PASSWORD_LENGTH + " characters.");
        }
    }

    private void requireText(String value, String label) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " is required.");
        }
    }

    private void requireTeacher(User actor) {
        if (actor == null || actor.getRole() != Role.TEACHER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can provision accounts.");
        }
    }

    private String normalizeEmail(String email) {
        return email == null ? null : email.trim().toLowerCase();
    }
}
