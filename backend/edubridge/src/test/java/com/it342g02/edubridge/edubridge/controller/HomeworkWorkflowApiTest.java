package com.it342g02.edubridge.edubridge.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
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
import com.it342g02.edubridge.edubridge.entity.Homework;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.HomeworkRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.SchoolClassRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;
import com.it342g02.edubridge.edubridge.repository.UserRepository;
import com.it342g02.edubridge.edubridge.security.JwtService;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class HomeworkWorkflowApiTest {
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
    private HomeworkRepository homeworkRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User teacher;
    private User otherTeacher;
    private User student;
    private User otherStudent;
    private User parent;
    private User otherParent;
    private SchoolClass schoolClass;
    private SchoolClass otherClass;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString();
        teacher = saveUser("teacher-" + suffix, Role.TEACHER);
        otherTeacher = saveUser("other-teacher-" + suffix, Role.TEACHER);
        student = saveUser("student-" + suffix, Role.STUDENT);
        otherStudent = saveUser("other-student-" + suffix, Role.STUDENT);
        parent = saveUser("parent-" + suffix, Role.PARENT);
        otherParent = saveUser("other-parent-" + suffix, Role.PARENT);
        schoolClass = saveClass(teacher, "Math");
        otherClass = saveClass(otherTeacher, "Science");
        enroll(student, schoolClass);
        enroll(otherStudent, otherClass);
        link(parent, student);
    }

    @Test
    void teachersCanManageOnlyTheirOwnHomework() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(schoolClass.getId(), "Fractions",
                                "Complete the worksheet", futureDueDate())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.schoolClass.id").value(schoolClass.getId()))
                .andReturn();
        long homeworkId = readId(created);

        mockMvc.perform(get("/api/homework")
                        .param("classId", String.valueOf(schoolClass.getId()))
                        .header("Authorization", bearer(teacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(homeworkId));

        mockMvc.perform(put("/api/homework/" + homeworkId)
                        .header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"schoolClass":{"id":%d},"title":"Hijack",
                                 "description":"Changed","dueDate":"%s"}
                                """.formatted(otherClass.getId(), futureDueDate())))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"schoolClass":{"id":%d},"title":"Unauthorized",
                                 "description":"Instructions","dueDate":"%s"}
                                """.formatted(schoolClass.getId(), futureDueDate())))
                .andExpect(status().isNotFound());

        MvcResult submitted = mockMvc.perform(post("/api/homework-submissions")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"homework":{"id":%d},"submissionContent":"Work to remove"}
                                """.formatted(homeworkId)))
                .andExpect(status().isCreated())
                .andReturn();
        long submissionId = readId(submitted);

        mockMvc.perform(delete("/api/homework/" + homeworkId)
                        .header("Authorization", bearer(otherTeacher)))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/homework/" + homeworkId)
                        .header("Authorization", bearer(teacher)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/homework-submissions/" + submissionId)
                        .header("Authorization", bearer(student)))
                .andExpect(status().isNotFound());
    }

    @Test
    void homeworkCreationValidatesFieldsClassOwnershipAndFutureDueDate() throws Exception {
        LocalDateTime future = futureDueDate();
        LocalDateTime past = LocalDateTime.now().minusMinutes(1);

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(schoolClass.getId(), "Future task", "Instructions", future)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ASSIGNED"));

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(schoolClass.getId(), "Past task", "Instructions", past)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The due date and time must be in the future."));

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(schoolClass.getId(), "   ", "Instructions", future)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("A homework title is required."));

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(schoolClass.getId(), "No instructions", "  ", future)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Homework instructions are required."));

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(schoolClass.getId(), "T".repeat(256), "Instructions", future)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The homework title cannot exceed 255 characters."));

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(schoolClass.getId(), "Long instructions", "I".repeat(16001), future)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Homework instructions cannot exceed 16000 characters."));

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(null, "No class", "Instructions", future)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("A class is required."));

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(schoolClass.getId(), "No deadline", "Instructions", null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("A due date is required."));

        mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(homeworkPayload(Long.MAX_VALUE, "Unknown class", "Instructions", future)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Class not found."));
    }

    @Test
    void identicalCreateRetryReturnsTheExistingHomework() throws Exception {
        LocalDateTime dueDate = futureDueDate();
        String payload = homeworkPayload(schoolClass.getId(), "Retry-safe assignment", "Same instructions", dueDate);

        MvcResult first = mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();

        MvcResult retry = mockMvc.perform(post("/api/homework")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();

        assertEquals(readId(first), readId(retry));
        assertEquals(1, homeworkRepository.count());
    }

    @Test
    void studentsCanSubmitOnlyTheirOwnWorkForEnrolledAssignedHomework() throws Exception {
        Homework homework = saveHomework(schoolClass, "Fractions", "ASSIGNED");
        Homework otherHomework = saveHomework(otherClass, "Science project", "ASSIGNED");
        Homework draft = saveHomework(schoolClass, "Not released", "DRAFT");

        mockMvc.perform(get("/api/homework")
                        .param("classId", String.valueOf(schoolClass.getId()))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(homework.getId()))
                .andExpect(jsonPath("$[1]").doesNotExist());

        mockMvc.perform(get("/api/homework/" + otherHomework.getId())
                        .header("Authorization", bearer(student)))
                .andExpect(status().isNotFound());

        String externalSubmission = """
                {"homework":{"id":%d},"student":{"id":%d},"submissionContent":"My answer"}
                """.formatted(otherHomework.getId(), student.getId());
        mockMvc.perform(post("/api/homework-submissions")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(externalSubmission))
                .andExpect(status().isNotFound());

        String draftSubmission = """
                {"homework":{"id":%d},"submissionContent":"My answer"}
                """.formatted(draft.getId());
        mockMvc.perform(post("/api/homework-submissions")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(draftSubmission))
                .andExpect(status().isNotFound());

        String submission = """
                {"homework":{"id":%d},"student":{"id":%d},"submissionContent":"  My answer  ",
                 "status":"GRADED","score":100,"feedback":"Forged"}
                """.formatted(homework.getId(), otherStudent.getId());
        MvcResult created = mockMvc.perform(post("/api/homework-submissions")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(submission))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.student.id").value(student.getId()))
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.submissionContent").value("My answer"))
                .andExpect(jsonPath("$.score").doesNotExist())
                .andReturn();
        long submissionId = readId(created);

        mockMvc.perform(post("/api/homework-submissions")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(submission))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/homework-submissions/" + submissionId)
                        .header("Authorization", bearer(otherStudent)))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/homework-submissions/" + submissionId)
                        .header("Authorization", bearer(otherStudent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"submissionContent":"Attempt to edit another student's work"}
                                """))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/homework-submissions/" + submissionId)
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"submissionContent":"Updated answer","status":"GRADED",
                                 "score":100,"feedback":"Forged"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.submissionContent").value("Updated answer"));
    }

    @Test
    void teachersCanGradeAndParentsCanReadOnlyLinkedChildHomework() throws Exception {
        Homework homework = saveHomework(schoolClass, "Reading response", "ASSIGNED");
        MvcResult submitted = mockMvc.perform(post("/api/homework-submissions")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"homework":{"id":%d},"submissionContent":"I identified the main idea."}
                                """.formatted(homework.getId())))
                .andExpect(status().isCreated())
                .andReturn();
        long submissionId = readId(submitted);

        mockMvc.perform(get("/api/homework-submissions")
                        .param("homeworkId", String.valueOf(homework.getId()))
                        .header("Authorization", bearer(teacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(submissionId));

        mockMvc.perform(get("/api/homework-submissions")
                        .param("homeworkId", String.valueOf(homework.getId()))
                        .header("Authorization", bearer(otherTeacher)))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/homework-submissions/" + submissionId)
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"score":92.5,"feedback":"Clear explanation."}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("GRADED"))
                .andExpect(jsonPath("$.score").value(92.5))
                .andExpect(jsonPath("$.feedback").value("Clear explanation."));

        mockMvc.perform(put("/api/homework-submissions/" + submissionId)
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"submissionContent":"Changed after grading"}
                                """))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/homework")
                        .param("classId", String.valueOf(schoolClass.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(homework.getId()));
        mockMvc.perform(get("/api/homework-submissions")
                        .param("studentId", String.valueOf(student.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(submissionId))
                .andExpect(jsonPath("$[0].status").value("GRADED"));
        mockMvc.perform(get("/api/homework-submissions/" + submissionId)
                        .header("Authorization", bearer(otherParent)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/homework-submissions")
                        .param("studentId", String.valueOf(otherStudent.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(put("/api/homework-submissions/" + submissionId)
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"score":100,"feedback":"Unauthorized"}
                                """))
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

    private void enroll(User enrolledStudent, SchoolClass enrolledClass) {
        StudentClass enrollment = new StudentClass();
        enrollment.setStudent(enrolledStudent);
        enrollment.setSchoolClass(enrolledClass);
        studentClassRepository.save(enrollment);
    }

    private void link(User linkedParent, User linkedStudent) {
        ParentStudent link = new ParentStudent();
        link.setParent(linkedParent);
        link.setStudent(linkedStudent);
        link.setRelationshipType("Parent");
        parentStudentRepository.save(link);
    }

    private Homework saveHomework(SchoolClass assignedClass, String title, String assignedStatus) {
        Homework homework = new Homework();
        homework.setSchoolClass(assignedClass);
        homework.setTitle(title);
        homework.setDescription("Instructions for " + title);
        homework.setDueDate(java.time.LocalDateTime.of(2026, 3, 20, 14, 0));
        homework.setStatus(assignedStatus);
        return homeworkRepository.save(homework);
    }

    private LocalDateTime futureDueDate() {
        return LocalDateTime.now().plusDays(2).withSecond(0).withNano(0);
    }

    private String homeworkPayload(Long classId, String title, String instructions, LocalDateTime dueDate)
            throws Exception {
        Map<String, Object> payload = new LinkedHashMap<>();
        if (classId != null) {
            payload.put("schoolClass", Map.of("id", classId));
        }
        payload.put("title", title);
        payload.put("description", instructions);
        payload.put("dueDate", dueDate == null ? null : dueDate.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        return objectMapper.writeValueAsString(payload);
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user);
    }

    private long readId(MvcResult result) throws Exception {
        JsonNode node = objectMapper.readTree(result.getResponse().getContentAsString());
        return node.get("id").asLong();
    }
}
