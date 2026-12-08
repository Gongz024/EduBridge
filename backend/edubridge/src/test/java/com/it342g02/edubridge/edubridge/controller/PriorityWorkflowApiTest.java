package com.it342g02.edubridge.edubridge.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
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
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.SchoolClassRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;
import com.it342g02.edubridge.edubridge.repository.UserRepository;
import com.it342g02.edubridge.edubridge.security.JwtService;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PriorityWorkflowApiTest {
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
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User teacher;
    private User otherTeacher;
    private User student;
    private User otherStudent;
    private User parent;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString();
        teacher = saveUser("teacher-" + suffix, Role.TEACHER);
        otherTeacher = saveUser("other-teacher-" + suffix, Role.TEACHER);
        student = saveUser("student-" + suffix, Role.STUDENT);
        otherStudent = saveUser("other-student-" + suffix, Role.STUDENT);
        parent = saveUser("parent-" + suffix, Role.PARENT);
    }

    @Test
    void signupAndAccountProvisioningEnforceAllowedRoles() throws Exception {
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Public","lastName":"Parent","email":"public-parent@example.test",
                                 "password":"Presentation123!","role":"PARENT"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("PARENT"));

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Public","lastName":"Teacher","email":"public-teacher@example.test",
                                 "password":"Presentation123!"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("TEACHER"));

        mockMvc.perform(post("/api/users")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Provisioned","lastName":"Student","email":"provisioned@example.test",
                                 "password":"Presentation123!","role":"STUDENT"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("STUDENT"));

        mockMvc.perform(post("/api/users")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Escalated","lastName":"User","email":"escalated@example.test",
                                 "password":"Presentation123!","role":"PARENT"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Only teachers can provision accounts."));
    }

    @Test
    void classEnrollmentEndpointsEnforceOwnershipAndStudentReadScope() throws Exception {
        MvcResult classResult = mockMvc.perform(post("/api/classes")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(classRequest(otherTeacher, "Fractions"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.teacher.id").value(teacher.getId()))
                .andReturn();
        long classId = readId(classResult);

        String enrollmentJson = objectMapper.writeValueAsString(
                java.util.Map.of("student", java.util.Map.of("id", student.getId()),
                        "schoolClass", java.util.Map.of("id", classId)));
        MvcResult enrollmentResult = mockMvc.perform(post("/api/student-classes")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(enrollmentJson))
                .andExpect(status().isCreated())
                .andReturn();
        long enrollmentId = readId(enrollmentResult);

        mockMvc.perform(post("/api/student-classes")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(enrollmentJson))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Student is already enrolled in this class."));

        mockMvc.perform(get("/api/student-classes")
                        .param("classId", String.valueOf(classId))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].student.id").value(student.getId()));

        String linkRequest = objectMapper.writeValueAsString(
                java.util.Map.of("parent", java.util.Map.of("id", parent.getId()),
                        "student", java.util.Map.of("id", student.getId()),
                        "relationshipType", "Parent"));
        mockMvc.perform(post("/api/parent-students")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(linkRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.student.id").value(student.getId()));
        mockMvc.perform(post("/api/parent-students")
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(linkRequest))
                .andExpect(status().isForbidden());
        String otherStudentLink = objectMapper.writeValueAsString(
                java.util.Map.of("parent", java.util.Map.of("id", parent.getId()),
                        "student", java.util.Map.of("id", otherStudent.getId()),
                        "relationshipType", "Parent"));
        mockMvc.perform(post("/api/parent-students")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(otherStudentLink))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/parent-students/link-child")
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"studentEmail":"%s","relationshipType":"Parent"}
                                """.formatted(student.getEmail())))
                .andExpect(status().isMethodNotAllowed());
        mockMvc.perform(get("/api/parent-students")
                        .param("parentId", String.valueOf(otherTeacher.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/student-classes")
                        .param("studentId", String.valueOf(student.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].schoolClass.id").value(classId));
        mockMvc.perform(get("/api/student-classes")
                        .param("studentId", String.valueOf(otherStudent.getId()))
                        .header("Authorization", bearer(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(post("/api/student-classes")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(enrollmentJson))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/student-classes/" + enrollmentId)
                        .header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/classes/" + classId)
                        .header("Authorization", bearer(otherTeacher)))
                .andExpect(status().isNotFound());
    }

    @Test
    void lessonMaterialAndCompletionContractsWorkForEnrolledStudents() throws Exception {
        SchoolClass schoolClass = new SchoolClass();
        schoolClass.setTeacher(teacher);
        schoolClass.setClassName("Reading");
        schoolClass.setSchoolYear("2026-2027");
        schoolClass = schoolClassRepository.save(schoolClass);

        StudentClass enrollment = new StudentClass();
        enrollment.setStudent(student);
        enrollment.setSchoolClass(schoolClass);
        studentClassRepository.save(enrollment);

        MvcResult lessonResult = mockMvc.perform(post("/api/lessons")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"schoolClass":{"id":%d},"title":"Main idea",
                                 "description":"Identify the central idea",
                                 "learningObjective":"Explain the passage",
                                 "content":"Read the passage and summarize it."}
                                """.formatted(schoolClass.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andReturn();
        long lessonId = readId(lessonResult);

        MvcResult materialResult = mockMvc.perform(post("/api/learning-materials")
                        .header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lesson":{"id":%d},"materialName":"Reading sheet",
                                 "description":"A short practice worksheet","materialType":"Worksheet",
                                 "fileUrl":"https://example.test/reading"}
                                """.formatted(lessonId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.description").value("A short practice worksheet"))
                .andReturn();
        long materialId = readId(materialResult);

        mockMvc.perform(get("/api/lessons")
                        .param("classId", String.valueOf(schoolClass.getId()))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(lessonId))
                .andExpect(jsonPath("$[0].status").value("PUBLISHED"));
        mockMvc.perform(get("/api/learning-materials")
                        .param("lessonId", String.valueOf(lessonId))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(materialId))
                .andExpect(jsonPath("$[0].description").value("A short practice worksheet"));

        mockMvc.perform(post("/api/lesson-progress")
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"lesson":{"id":%d},"student":{"id":%d}}
                                """.formatted(lessonId, otherStudent.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.student.id").value(student.getId()))
                .andExpect(jsonPath("$.status").value("COMPLETED"));
        mockMvc.perform(get("/api/lesson-progress")
                        .param("lessonId", String.valueOf(lessonId))
                        .param("studentId", String.valueOf(student.getId()))
                        .header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("COMPLETED"));

        String lessonUpdate = """
                {"schoolClass":{"id":%d},"title":"Changed"}
                """.formatted(schoolClass.getId());
        mockMvc.perform(put("/api/lessons/" + lessonId)
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(lessonUpdate))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/lessons/" + lessonId)
                        .header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/lessons/" + lessonId)
                        .header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(lessonUpdate))
                .andExpect(status().isNotFound());

        String materialUpdate = """
                {"lesson":{"id":%d},"materialName":"Updated","description":"Updated description",
                 "materialType":"Worksheet","fileUrl":"https://example.test/updated"}
                """.formatted(lessonId);
        mockMvc.perform(put("/api/learning-materials/" + materialId)
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(materialUpdate))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/learning-materials/" + materialId)
                        .header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/users/" + student.getId())
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Updated","lastName":"Student","email":"changed@example.test",
                                 "role":"TEACHER"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(student.getEmail()))
                .andExpect(jsonPath("$.role").value("STUDENT"));
    }

    @Test
    void announcementsAndParentLinksAreScopedToTheTeachersOwnClass() throws Exception {
        SchoolClass ownClass = schoolClassRepository.save(classRequest(teacher, "Own class"));
        SchoolClass otherClass = schoolClassRepository.save(classRequest(otherTeacher, "Other class"));
        StudentClass enrollment = new StudentClass();
        enrollment.setStudent(student);
        enrollment.setSchoolClass(ownClass);
        studentClassRepository.save(enrollment);

        // an announcement needs a class, and only that class's teacher may post to it
        mockMvc.perform(post("/api/announcements").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"No class\",\"message\":\"Hi\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/announcements").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"schoolClass\":{\"id\":" + otherClass.getId() + "},\"title\":\"Hi\",\"message\":\"Hi\"}"))
                .andExpect(status().isNotFound());
        MvcResult created = mockMvc.perform(post("/api/announcements").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"schoolClass\":{\"id\":" + ownClass.getId() + "},\"title\":\" Trip \",\"message\":\"Bring lunch\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Trip"))
                .andReturn();
        long announcementId = readId(created);

        mockMvc.perform(put("/api/announcements/" + announcementId).header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Hijack\",\"message\":\"x\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/announcements/" + announcementId).header("Authorization", bearer(otherTeacher)))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/announcements/" + announcementId).header("Authorization", bearer(teacher)))
                .andExpect(status().isNoContent());

        // teachers can list parent accounts to link; other roles and other account types stay hidden
        mockMvc.perform(get("/api/users").param("role", "PARENT").header("Authorization", bearer(teacher)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/users").param("role", "PARENT").header("Authorization", bearer(parent)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/users").param("role", "TEACHER").header("Authorization", bearer(teacher)))
                .andExpect(status().isForbidden());

        // parents can be linked only to students enrolled in the teacher's own classes
        mockMvc.perform(post("/api/parent-students").header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parent\":{\"id\":" + parent.getId() + "},\"student\":{\"id\":" + student.getId() + "}}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/parent-students").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parent\":{\"id\":" + parent.getId() + "},\"student\":{\"id\":" + student.getId() + "}}"))
                .andExpect(status().isCreated());
    }

    @Test
    void familyMissionsCompletionsAndPointsAreScopedToTheMissionsClass() throws Exception {
        SchoolClass ownClass = schoolClassRepository.save(classRequest(teacher, "Mission class"));
        StudentClass enrollment = new StudentClass();
        enrollment.setStudent(student);
        enrollment.setSchoolClass(ownClass);
        studentClassRepository.save(enrollment);

        long linkId = readId(mockMvc.perform(post("/api/parent-students").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parent\":{\"id\":" + parent.getId() + "},\"student\":{\"id\":" + student.getId() + "}}"))
                .andExpect(status().isCreated())
                .andReturn());

        String missionBody = "{\"schoolClass\":{\"id\":" + ownClass.getId() + "},\"title\":\"Measure\",\"points\":10,"
                + "\"dueDate\":\"2099-01-01T23:59:00\"}";
        // only the class's own teacher can create or delete its missions
        mockMvc.perform(post("/api/family-missions").header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON).content(missionBody))
                .andExpect(status().isNotFound());
        long missionId = readId(mockMvc.perform(post("/api/family-missions").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON).content(missionBody))
                .andExpect(status().isCreated())
                .andReturn());
        mockMvc.perform(delete("/api/family-missions/" + missionId).header("Authorization", bearer(otherTeacher)))
                .andExpect(status().isNotFound());

        // only a parent records a completion, for their own linked child
        String completion = "{\"mission\":{\"id\":" + missionId + "},\"parentStudent\":{\"id\":" + linkId
                + "},\"completionStatus\":\"COMPLETED\",\"teacherFeedback\":\"self-approved\"}";
        mockMvc.perform(post("/api/mission-participations").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON).content(completion))
                .andExpect(status().isForbidden());
        User otherParent = saveUser("other-parent-" + UUID.randomUUID(), Role.PARENT);
        mockMvc.perform(post("/api/mission-participations").header("Authorization", bearer(otherParent))
                        .contentType(MediaType.APPLICATION_JSON).content(completion))
                .andExpect(status().isNotFound());
        long participationId = readId(mockMvc.perform(post("/api/mission-participations")
                        .header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON).content(completion))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.teacherFeedback").doesNotExist())
                .andReturn());

        // only the mission's teacher reviews it
        String review = "{\"teacherFeedback\":\"Great work\"}";
        mockMvc.perform(put("/api/mission-participations/" + participationId).header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON).content(review))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/mission-participations/" + participationId).header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON).content(review))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/mission-participations/" + participationId).header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON).content(review))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.teacherFeedback").value("Great work"));

        // points: the mission's teacher, to a student enrolled in that class
        String award = "{\"mission\":{\"id\":" + missionId + "},\"user\":{\"id\":%d},\"points\":10}";
        mockMvc.perform(post("/api/point-transactions").header("Authorization", bearer(otherTeacher))
                        .contentType(MediaType.APPLICATION_JSON).content(award.formatted(student.getId())))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/point-transactions").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON).content(award.formatted(otherStudent.getId())))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/point-transactions").header("Authorization", bearer(teacher))
                        .contentType(MediaType.APPLICATION_JSON).content(award.formatted(student.getId())))
                .andExpect(status().isCreated());
    }

    @Test
    void studentsAskToJoinAClassAndOnlyItsTeacherAnswers() throws Exception {
        SchoolClass schoolClass = classRequest(teacher, "Science");
        schoolClass = schoolClassRepository.save(schoolClass);
        long classId = schoolClass.getId();
        String body = "{\"schoolClass\":{\"id\":" + classId + "}}";

        mockMvc.perform(get("/api/classes/catalog").header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + classId + ")].teacher.id").value(teacher.getId().intValue()));
        mockMvc.perform(get("/api/classes/catalog").header("Authorization", bearer(teacher)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/enrollment-requests").header("Authorization", bearer(parent))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        long requestId = readId(mockMvc.perform(post("/api/enrollment-requests").header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn());
        mockMvc.perform(post("/api/enrollment-requests").header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());

        // the teacher is notified, with the class attached so the app can link to it
        mockMvc.perform(get("/api/notifications").param("userId", teacher.getId().toString())
                        .header("Authorization", bearer(teacher)))
                .andExpect(jsonPath("$[0].notificationType").value("ENROLLMENT_REQUEST"))
                .andExpect(jsonPath("$[0].schoolClass.id").value(classId));
        mockMvc.perform(get("/api/enrollment-requests").param("classId", String.valueOf(classId))
                        .header("Authorization", bearer(teacher)))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].student.id").value(student.getId()));

        mockMvc.perform(post("/api/enrollment-requests/" + requestId + "/accept").header("Authorization", bearer(otherTeacher)))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/enrollment-requests/" + requestId + "/accept").header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/enrollment-requests/" + requestId + "/accept").header("Authorization", bearer(teacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));
        mockMvc.perform(post("/api/enrollment-requests/" + requestId + "/reject").header("Authorization", bearer(teacher)))
                .andExpect(status().isConflict());
        org.junit.jupiter.api.Assertions.assertTrue(
                studentClassRepository.existsByStudent_IdAndSchoolClass_Id(student.getId(), classId));
        mockMvc.perform(post("/api/enrollment-requests").header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());

        long rejectedId = readId(mockMvc.perform(post("/api/enrollment-requests").header("Authorization", bearer(otherStudent))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andReturn());
        mockMvc.perform(post("/api/enrollment-requests/" + rejectedId + "/reject").header("Authorization", bearer(teacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
        org.junit.jupiter.api.Assertions.assertFalse(
                studentClassRepository.existsByStudent_IdAndSchoolClass_Id(otherStudent.getId(), classId));
        mockMvc.perform(get("/api/enrollment-requests").header("Authorization", bearer(otherStudent)))
                .andExpect(jsonPath("$[0].status").value("REJECTED"));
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

    private SchoolClass classRequest(User submittedTeacher, String name) {
        SchoolClass schoolClass = new SchoolClass();
        schoolClass.setTeacher(submittedTeacher);
        schoolClass.setClassName(name);
        schoolClass.setSchoolYear("2026-2027");
        return schoolClass;
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user);
    }

    private long readId(MvcResult result) throws Exception {
        JsonNode node = objectMapper.readTree(result.getResponse().getContentAsString());
        return node.get("id").asLong();
    }
}
