package com.it342g02.edubridge.edubridge.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.it342g02.edubridge.edubridge.entity.SchoolClass;

@Repository
public interface SchoolClassRepository extends JpaRepository<SchoolClass, Long> {
    List<SchoolClass> findByTeacher_Id(Long teacherId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select schoolClass from SchoolClass schoolClass where schoolClass.id = :classId")
    Optional<SchoolClass> findByIdForUpdate(@Param("classId") Long classId);
}
