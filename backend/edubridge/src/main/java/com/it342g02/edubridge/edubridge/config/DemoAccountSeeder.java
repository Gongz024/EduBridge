package com.it342g02.edubridge.edubridge.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.UserRepository;

@Component
@Profile("demo")
@ConditionalOnProperty(name = "app.demo-seed.enabled", havingValue = "true")
public class DemoAccountSeeder implements ApplicationRunner {
    private final UserRepository userRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final PasswordEncoder passwordEncoder;
    private final String password;

    public DemoAccountSeeder(UserRepository userRepository,
                             ParentStudentRepository parentStudentRepository,
                             PasswordEncoder passwordEncoder,
                             @Value("${app.demo.password}") String password) {
        this.userRepository = userRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.passwordEncoder = passwordEncoder;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        User teacher = ensureAccount("teacher.demo@edubridge.local", "Demo", "Teacher", Role.TEACHER);
        User student = ensureAccount("student.demo@edubridge.local", "Demo", "Student", Role.STUDENT);
        User parent = ensureAccount("parent.demo@edubridge.local", "Demo", "Parent", Role.PARENT);

        if (!parentStudentRepository.existsByParent_IdAndStudent_Id(parent.getId(), student.getId())) {
            ParentStudent link = new ParentStudent();
            link.setParent(parent);
            link.setStudent(student);
            link.setRelationshipType("Parent");
            parentStudentRepository.save(link);
        }
    }

    private User ensureAccount(String email, String firstName, String lastName, Role role) {
        User existing = userRepository.findByEmail(email).orElse(null);
        if (existing != null) {
            if (existing.getRole() != role) {
                throw new IllegalStateException("Demo email is already used by an account with a different role.");
            }
            return existing;
        }

        User user = new User();
        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(role);
        return userRepository.save(user);
    }
}
