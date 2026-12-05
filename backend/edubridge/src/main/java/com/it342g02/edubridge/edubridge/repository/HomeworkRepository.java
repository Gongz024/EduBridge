package com.it342g02.edubridge.edubridge.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.it342g02.edubridge.edubridge.entity.Homework;

@Repository
public interface HomeworkRepository extends JpaRepository<Homework, Long> {
    List<Homework> findBySchoolClass_Id(Long classId);
    List<Homework> findBySchoolClass_Teacher_Id(Long teacherId);
    List<Homework> findBySchoolClass_IdInAndStatus(List<Long> classIds, String status);
    List<Homework> findBySchoolClass_IdAndTitleAndDescriptionAndDueDateOrderByIdAsc(
            Long classId, String title, String description, LocalDateTime dueDate);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select homework from Homework homework where homework.id = :homeworkId")
    Optional<Homework> findByIdForUpdate(@Param("homeworkId") Long homeworkId);
}
