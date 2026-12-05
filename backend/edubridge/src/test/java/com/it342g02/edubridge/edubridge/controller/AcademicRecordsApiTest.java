package com.it342g02.edubridge.edubridge.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.SchoolClassRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;
import com.it342g02.edubridge.edubridge.repository.UserRepository;
import com.it342g02.edubridge.edubridge.security.JwtService;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AcademicRecordsApiTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SchoolClassRepository schoolClassRepository;

    @Autowired
    private StudentClassRepository studentClassRepository;

    @Autowired
    private ParentStudentRepository parentStudentRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User teacher;
    private User otherTeacher;
    private User student;
    private User otherStudent;
    private User parent;
    private SchoolClass schoolClass;
    private StudentClass enrollment;
    private StudentClass otherEnrollment;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString();
        teacher = saveUser("teacher-" + suffix, Role.TEACHER);
        otherTeacher = saveUser("other-teacher-" + suffix, Role.TEACHER);
        student = saveUser("student-" + suffix, Role.STUDENT);
        otherStudent = saveUser("other-student-" + suffix, Role.STUDENT);
        parent = saveUser("parent-" + suffix, Role.PARENT);

        schoolClass = saveClass(teacher, "Math");
        enrollment = saveEnrollment(student, schoolClass);
        otherEnrollment = saveEnrollment(otherStudent, schoolClass);
        ParentStudent link = new ParentStudent();
        link.setParent(parent);
        link.setStudent(student);
        link.setRelationshipType("Parent");
        parentStudentRepository.save(link);
    }

    @Test
    void attendanceIsEditableAndScopedToTeacherStudentAndLinkedParent() throws Exception {
        String request = attendanceRequest(enrollment.getId(), "PRESENT", "On time");
        MvcResult created = mockMvc.perform(post("/api/attendance")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attendanceStatus").value("PRESENT"))
                .andReturn();
        long attendanceId = readId(created);

        mockMvc.perform(post("/api/attendance")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "Attendance is already recorded for this student on this date. Edit the existing record."));

        mockMvc.perform(put("/api/attendance/" + attendanceId)
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(attendanceRequest(enrollment.getId(), "LATE", "Arrived after class started")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attendanceStatus").value("LATE"));

        mockMvc.perform(post("/api/attendance")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(attendanceRequest(otherEnrollment.getId(), "ABSENT", "")))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/attendance")
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].studentClass.student.id").value(student.getId()));

        mockMvc.perform(get("/api/attendance")
                        .param("studentClassId", String.valueOf(otherEnrollment.getId()))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(get("/api/attendance/" + attendanceId)
                        .header("Authorization", bearer(otherStudent)))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/attendance")
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].studentClass.student.id").value(student.getId()));

        mockMvc.perform(get("/api/attendance")
                        .param("studentClassId", String.valueOf(otherEnrollment.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(put("/api/attendance/" + attendanceId)
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/attendance/" + attendanceId)
                        .header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/attendance/" + attendanceId)
                        .header("Authorization", bearer(otherTeacher)))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/attendance/" + attendanceId)
                        .header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/attendance")
                        .header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/attendance")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"studentClass":{"id":%d},"attendanceDate":"2026-12-04",
                                 "attendanceStatus":"UNKNOWN"}
                                """.formatted(enrollment.getId())))
                .andExpect(status().isBadRequest());
    }

    @Test
    void gradesValidateScoresAndEnforceTeacherStudentAndParentScopes() throws Exception {
        String request = gradeRequest(enrollment.getId(), "Quiz 1", "18.50", "20.00");
        MvcResult created = mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assessmentName").value("Quiz 1"))
                .andExpect(jsonPath("$.score").value(18.5))
                .andReturn();
        long gradeId = readId(created);

        mockMvc.perform(put("/api/grades/" + gradeId)
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(enrollment.getId(), "Quiz 1 revised", "19.00", "20.00")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assessmentName").value("Quiz 1 revised"))
                .andExpect(jsonPath("$.score").value(19.0));

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(otherEnrollment.getId(), "Quiz 1", "15.00", "20.00")))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(enrollment.getId(), "Invalid score", "-1", "20")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Score cannot be negative."));

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(enrollment.getId(), "Invalid maximum", "1", "0")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Maximum score must be greater than zero."));

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(enrollment.getId(), "Score above maximum", "21", "20")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Score cannot exceed the maximum score."));

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"studentClass":{"id":%d},"assessmentName":"   ",
                                 "gradeDate":"2026-12-04"}
                                """.formatted(enrollment.getId())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("An assessment name is required."));

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"studentClass":{"id":%d},"assessmentName":"Missing date"}
                                """.formatted(enrollment.getId())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("A grade date is required."));

        mockMvc.perform(get("/api/grades")
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].studentClass.student.id").value(student.getId()));

        mockMvc.perform(get("/api/grades")
                        .param("studentClassId", String.valueOf(otherEnrollment.getId()))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(get("/api/grades/" + gradeId)
                        .header("Authorization", bearer(otherStudent)))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/grades")
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].studentClass.student.id").value(student.getId()));

        mockMvc.perform(get("/api/grades")
                        .param("studentClassId", String.valueOf(otherEnrollment.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(put("/api/grades/" + gradeId)
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/grades/" + gradeId)
                        .header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/grades/" + gradeId)
                        .header("Authorization", bearer(otherTeacher)))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/grades/" + gradeId)
                        .header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(999999L, "Unknown enrollment", "1", "2")))
                .andExpect(status().isNotFound());
    }

    @Test
    void parentCannotCreateOrModifyAcademicRecords() throws Exception {
        MvcResult attendanceResult = mockMvc.perform(post("/api/attendance")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(attendanceRequest(enrollment.getId(), "PRESENT", "")))
                .andExpect(status().isCreated())
                .andReturn();
        long attendanceId = readId(attendanceResult);

        MvcResult gradeResult = mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(enrollment.getId(), "Test grade", "8", "10")))
                .andExpect(status().isCreated())
                .andReturn();
        long gradeId = readId(gradeResult);

        mockMvc.perform(post("/api/attendance")
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(attendanceRequest(enrollment.getId(), "ABSENT", "")))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/attendance/" + attendanceId)
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(attendanceRequest(enrollment.getId(), "ABSENT", "")))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/grades")
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(enrollment.getId(), "Unauthorized grade", "10", "10")))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/grades/" + gradeId)
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(gradeRequest(enrollment.getId(), "Changed grade", "10", "10")))
                .andExpect(status().isForbidden());
    }

    @Test
    void parentMonitoringEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/parent-students")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/student-classes")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/attendance")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/grades")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/homework")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/homework-submissions")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/lessons")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/lesson-progress")).andExpect(status().isUnauthorized());
    }

    @Test
    void parentWithoutLinkedChildrenReceivesNoMonitoringRecords() throws Exception {
        User unlinkedParent = saveUser("unlinked-parent-" + UUID.randomUUID(), Role.PARENT);
        String authorization = bearer(unlinkedParent);

        mockMvc.perform(get("/api/parent-students").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get("/api/student-classes").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get("/api/attendance").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get("/api/grades").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get("/api/homework").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get("/api/homework-submissions").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get("/api/lessons").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get("/api/lesson-progress").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void parentCanReadOnlyLinkedChildLessonProgress() throws Exception {
        MvcResult lessonResult = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"schoolClass":{"id":%d},"title":"Parent progress lesson"}
                                """.formatted(schoolClass.getId())))
                .andExpect(status().isCreated())
                .andReturn();
        long lessonId = readId(lessonResult);

        MvcResult linkedProgress = mockMvc.perform(post("/api/lesson-progress")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lesson":{"id":%d}}
                                """.formatted(lessonId)))
                .andExpect(status().isCreated())
                .andReturn();
        long linkedProgressId = readId(linkedProgress);

        MvcResult unlinkedProgress = mockMvc.perform(post("/api/lesson-progress")
                        .header("Authorization", bearer(otherStudent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lesson":{"id":%d}}
                                """.formatted(lessonId)))
                .andExpect(status().isCreated())
                .andReturn();
        long unlinkedProgressId = readId(unlinkedProgress);

        mockMvc.perform(get("/api/parent-students")
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].student.id").value(student.getId()));

        mockMvc.perform(get("/api/lesson-progress")
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].student.id").value(student.getId()));

        mockMvc.perform(get("/api/lesson-progress")
                        .param("lessonId", String.valueOf(lessonId))
                        .param("studentId", String.valueOf(otherStudent.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(get("/api/lesson-progress/" + unlinkedProgressId)
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/lesson-progress/" + linkedProgressId)
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.student.id").value(student.getId()));

        mockMvc.perform(put("/api/lesson-progress/" + linkedProgressId)
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lesson":{"id":%d}}
                                """.formatted(lessonId)))
                .andExpect(status().isForbidden());
    }

    private User saveUser(String localPart, Role role) {
        User user = new User();
        user.setFirstName("Test");
        user.setLastName(role.name());
        user.setEmail(localPart + "@example.test");
        user.setPasswordHash(passwordEncoder.encode("Presentation123!"));
        user.setRole(role);
        return userRepository.save(user);
    }

    private SchoolClass saveClass(User owner, String name) {
        SchoolClass schoolClass = new SchoolClass();
        schoolClass.setTeacher(owner);
        schoolClass.setClassName(name);
        schoolClass.setSchoolYear("2026-2027");
        return schoolClassRepository.save(schoolClass);
    }

    private StudentClass saveEnrollment(User enrolledStudent, SchoolClass targetClass) {
        StudentClass enrollment = new StudentClass();
        enrollment.setStudent(enrolledStudent);
        enrollment.setSchoolClass(targetClass);
        return studentClassRepository.save(enrollment);
    }

    private String attendanceRequest(Long studentClassId, String attendanceStatus, String remarks) throws Exception {
        return objectMapper.writeValueAsString(Map.of(
                "studentClass", Map.of("id", studentClassId),
                "attendanceDate", "2026-12-04",
                "attendanceStatus", attendanceStatus,
                "remarks", remarks));
    }

    private String gradeRequest(Long studentClassId, String assessmentName, String score, String maxScore)
            throws Exception {
        return objectMapper.writeValueAsString(Map.of(
                "studentClass", Map.of("id", studentClassId),
                "assessmentName", assessmentName,
                "score", new BigDecimal(score),
                "maxScore", new BigDecimal(maxScore),
                "gradeDate", "2026-12-04",
                "remarks", "Test record"));
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user);
    }

    private long readId(MvcResult result) throws Exception {
        JsonNode node = objectMapper.readTree(result.getResponse().getContentAsString());
        return node.get("id").asLong();
    }
}
