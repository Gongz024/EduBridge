package com.it342g02.edubridge.edubridge.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.DeliveryMethod;
import com.it342g02.edubridge.edubridge.entity.EnrollmentRequest;
import com.it342g02.edubridge.edubridge.entity.Notification;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;
import com.it342g02.edubridge.edubridge.entity.StudentClass;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.EnrollmentRequestRepository;
import com.it342g02.edubridge.edubridge.repository.NotificationRepository;
import com.it342g02.edubridge.edubridge.repository.SchoolClassRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

@Service
public class EnrollmentRequestService {
    private final EnrollmentRequestRepository repository;
    private final SchoolClassRepository schoolClassRepository;
    private final StudentClassRepository studentClassRepository;
    private final NotificationRepository notificationRepository;
    private final SchoolClassService schoolClassService;

    public EnrollmentRequestService(EnrollmentRequestRepository repository,
                                    SchoolClassRepository schoolClassRepository,
                                    StudentClassRepository studentClassRepository,
                                    NotificationRepository notificationRepository,
                                    SchoolClassService schoolClassService) {
        this.repository = repository;
        this.schoolClassRepository = schoolClassRepository;
        this.studentClassRepository = studentClassRepository;
        this.notificationRepository = notificationRepository;
        this.schoolClassService = schoolClassService;
    }

    /** A student asks to join a class; the class's teacher is notified. */
    @Transactional
    public EnrollmentRequest request(User actor, Long classId) {
        if (actor == null || actor.getRole() != Role.STUDENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only students can ask to join a class.");
        }
        if (classId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a class to join.");
        }
        SchoolClass schoolClass = schoolClassRepository.findByIdForUpdate(classId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Class not found."));
        if (studentClassRepository.existsByStudent_IdAndSchoolClass_Id(actor.getId(), classId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You are already enrolled in this class.");
        }
        if (repository.existsByStudent_IdAndSchoolClass_IdAndStatus(actor.getId(), classId, EnrollmentRequest.PENDING)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already asked to join this class.");
        }

        EnrollmentRequest request = new EnrollmentRequest();
        request.setStudent(actor);
        request.setSchoolClass(schoolClass);
        request.setStatus(EnrollmentRequest.PENDING);
        request.setRequestedAt(LocalDateTime.now());
        EnrollmentRequest saved = repository.save(request);

        notify(schoolClass.getTeacher(), schoolClass, "ENROLLMENT_REQUEST",
                fullName(actor) + " asked to join " + schoolClass.getClassName() + ".");
        return saved;
    }

    /** Teachers see pending requests for their classes; students see their own requests. */
    public List<EnrollmentRequest> list(User actor, Long classId) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required.");
        }
        if (actor.getRole() == Role.TEACHER) {
            if (classId != null) {
                schoolClassService.requireOwnedClass(actor, classId);
                return repository.findBySchoolClass_IdAndStatusOrderByRequestedAtAsc(classId, EnrollmentRequest.PENDING);
            }
            return repository.findBySchoolClass_Teacher_IdAndStatusOrderByRequestedAtAsc(actor.getId(), EnrollmentRequest.PENDING);
        }
        if (actor.getRole() == Role.STUDENT) {
            return repository.findByStudent_IdOrderByRequestedAtDesc(actor.getId());
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot view enrollment requests.");
    }

    /** The class's teacher accepts (enrolling the student) or rejects a pending request. */
    @Transactional
    public EnrollmentRequest respond(User actor, Long id, boolean accept) {
        EnrollmentRequest request = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found."));
        // throws 404 when the class belongs to another teacher
        SchoolClass schoolClass = schoolClassService.requireOwnedClassForUpdate(actor, request.getSchoolClass().getId());
        if (!EnrollmentRequest.PENDING.equals(request.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This request has already been answered.");
        }

        User student = request.getStudent();
        if (accept && !studentClassRepository.existsByStudent_IdAndSchoolClass_Id(student.getId(), schoolClass.getId())) {
            StudentClass enrollment = new StudentClass();
            enrollment.setStudent(student);
            enrollment.setSchoolClass(schoolClass);
            enrollment.setEnrollmentDate(LocalDate.now());
            studentClassRepository.save(enrollment);
        }
        request.setStatus(accept ? EnrollmentRequest.ACCEPTED : EnrollmentRequest.REJECTED);
        request.setRespondedAt(LocalDateTime.now());
        EnrollmentRequest saved = repository.save(request);

        notify(student, schoolClass, accept ? "ENROLLMENT_ACCEPTED" : "ENROLLMENT_REJECTED",
                "Your request to join " + schoolClass.getClassName() + " was " + (accept ? "accepted." : "declined."));
        return saved;
    }

    private void notify(User recipient, SchoolClass schoolClass, String type, String message) {
        Notification notification = new Notification();
        notification.setUser(recipient);
        notification.setSchoolClass(schoolClass);
        notification.setNotificationType(type);
        notification.setMessage(message);
        notification.setDeliveryMethod(DeliveryMethod.PUSH);
        notification.setSentAt(LocalDateTime.now());
        notification.setStatus("UNREAD");
        notificationRepository.save(notification);
    }

    private static String fullName(User user) {
        String name = ((user.getFirstName() == null ? "" : user.getFirstName()) + " "
                + (user.getLastName() == null ? "" : user.getLastName())).trim();
        return name.isEmpty() ? "A student" : name;
    }
}
