package com.it342g02.edubridge.edubridge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.SchoolClassRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;
import com.it342g02.edubridge.edubridge.repository.UserRepository;

class StudentClassServiceTest {

    @Test
    void duplicateEnrollmentIsRejected() {
        StudentClassRepository enrollments = mock(StudentClassRepository.class);
        SchoolClassRepository classes = mock(SchoolClassRepository.class);
        UserRepository users = mock(UserRepository.class);
        StudentClassService service = new StudentClassService(
                enrollments, classes, users, mock(ParentStudentRepository.class));
        User teacher = user(1L, Role.TEACHER);
        User student = user(2L, Role.STUDENT);
        SchoolClass schoolClass = new SchoolClass();
        schoolClass.setId(3L);
        schoolClass.setTeacher(teacher);
        when(classes.findById(3L)).thenReturn(Optional.of(schoolClass));
        when(users.findById(2L)).thenReturn(Optional.of(student));
        when(enrollments.existsByStudent_IdAndSchoolClass_Id(2L, 3L)).thenReturn(true);

        StudentClass request = new StudentClass();
        request.setStudent(student);
        request.setSchoolClass(schoolClass);
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createStudentClass(teacher, request));

        assertEquals(409, exception.getStatusCode().value());
    }

    @Test
    void studentCanOnlyListTheirOwnEnrollments() {
        StudentClassRepository enrollments = mock(StudentClassRepository.class);
        StudentClassService service = new StudentClassService(
                enrollments, mock(SchoolClassRepository.class), mock(UserRepository.class),
                mock(ParentStudentRepository.class));
        User student = user(7L, Role.STUDENT);

        assertTrue(service.getAllStudentClasses(student, null, 99L).isEmpty());
        service.getAllStudentClasses(student, null, null);

        verify(enrollments).findByStudent_Id(7L);
    }

    @Test
    void teacherCannotEnrollStudentInAnotherTeachersClass() {
        StudentClassRepository enrollments = mock(StudentClassRepository.class);
        SchoolClassRepository classes = mock(SchoolClassRepository.class);
        StudentClassService service = new StudentClassService(
                enrollments, classes, mock(UserRepository.class), mock(ParentStudentRepository.class));
        User actor = user(1L, Role.TEACHER);
        SchoolClass schoolClass = new SchoolClass();
        schoolClass.setId(3L);
        schoolClass.setTeacher(user(4L, Role.TEACHER));
        when(classes.findById(3L)).thenReturn(Optional.of(schoolClass));

        StudentClass request = new StudentClass();
        request.setStudent(user(2L, Role.STUDENT));
        request.setSchoolClass(schoolClass);
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createStudentClass(actor, request));

        assertEquals(404, exception.getStatusCode().value());
    }

    @Test
    void parentCanOnlyListEnrollmentsForLinkedStudent() {
        StudentClassRepository enrollments = mock(StudentClassRepository.class);
        ParentStudentRepository parentStudents = mock(ParentStudentRepository.class);
        StudentClassService service = new StudentClassService(
                enrollments, mock(SchoolClassRepository.class), mock(UserRepository.class), parentStudents);
        User parent = user(8L, Role.PARENT);
        when(parentStudents.existsByParent_IdAndStudent_Id(8L, 7L)).thenReturn(true);

        service.getAllStudentClasses(parent, null, 7L);
        assertTrue(service.getAllStudentClasses(parent, null, 9L).isEmpty());

        verify(enrollments).findByStudent_Id(7L);
        verify(enrollments, org.mockito.Mockito.never()).findByStudent_Id(9L);
    }

    private User user(Long id, Role role) {
        User user = new User();
        user.setId(id);
        user.setRole(role);
        return user;
    }
}
