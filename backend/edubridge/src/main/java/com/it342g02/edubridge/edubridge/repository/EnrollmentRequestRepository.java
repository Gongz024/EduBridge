package com.it342g02.edubridge.edubridge.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import com.it342g02.edubridge.edubridge.entity.EnrollmentRequest;

@Repository
public interface EnrollmentRequestRepository extends JpaRepository<EnrollmentRequest, Long> {
    List<EnrollmentRequest> findByStudent_IdOrderByRequestedAtDesc(Long studentId);
    List<EnrollmentRequest> findBySchoolClass_IdAndStatusOrderByRequestedAtAsc(Long classId, String status);
    List<EnrollmentRequest> findBySchoolClass_Teacher_IdAndStatusOrderByRequestedAtAsc(Long teacherId, String status);
    boolean existsByStudent_IdAndSchoolClass_IdAndStatus(Long studentId, Long classId, String status);
}
