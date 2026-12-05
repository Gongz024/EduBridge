package com.it342g02.edubridge.edubridge.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.it342g02.edubridge.edubridge.entity.StudentClass;

@Repository
public interface StudentClassRepository extends JpaRepository<StudentClass, Long> {
    List<StudentClass> findBySchoolClass_Id(Long classId);
    List<StudentClass> findByStudent_Id(Long studentId);
    List<StudentClass> findBySchoolClass_Teacher_Id(Long teacherId);
    List<StudentClass> findBySchoolClass_Teacher_IdAndStudent_Id(Long teacherId, Long studentId);
    List<StudentClass> findByStudent_IdAndSchoolClass_Id(Long studentId, Long classId);
    boolean existsByStudent_IdAndSchoolClass_Id(Long studentId, Long classId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select enrollment from StudentClass enrollment where enrollment.id = :enrollmentId")
    Optional<StudentClass> findByIdForUpdate(@Param("enrollmentId") Long enrollmentId);
}
