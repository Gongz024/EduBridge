package com.it342g02.edubridge.edubridge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.SchoolClassRepository;

class SchoolClassServiceTest {

    @Test
    void createUsesAuthenticatedTeacherInsteadOfRequestTeacher() {
        SchoolClassRepository repository = mock(SchoolClassRepository.class);
        SchoolClassService service = new SchoolClassService(repository);
        User actor = user(11L, Role.TEACHER);
        User requestedTeacher = user(99L, Role.TEACHER);
        SchoolClass schoolClass = new SchoolClass();
        schoolClass.setTeacher(requestedTeacher);
        schoolClass.setClassName("4A");
        schoolClass.setSchoolYear("2026-2027");
        when(repository.save(any(SchoolClass.class))).thenAnswer(invocation -> invocation.getArgument(0));

        SchoolClass created = service.createSchoolClass(actor, schoolClass);

        assertSame(actor, created.getTeacher());
        assertNull(created.getId());
    }

    @Test
    void nonTeacherCannotCreateClass() {
        SchoolClassService service = new SchoolClassService(mock(SchoolClassRepository.class));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createSchoolClass(user(12L, Role.STUDENT), new SchoolClass()));

        assertEquals(403, exception.getStatusCode().value());
    }

    private User user(Long id, Role role) {
        User user = new User();
        user.setId(id);
        user.setRole(role);
        return user;
    }
}
