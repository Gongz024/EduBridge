package com.it342g02.edubridge.edubridge.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import com.it342g02.edubridge.edubridge.entity.HomeworkSubmission;

@Repository
public interface HomeworkSubmissionRepository extends JpaRepository<HomeworkSubmission, Long> {
    List<HomeworkSubmission> findByHomework_Id(Long homeworkId);
    List<HomeworkSubmission> findByHomework_IdAndStudent_Id(Long homeworkId, Long studentId);
    List<HomeworkSubmission> findByHomework_SchoolClass_Teacher_Id(Long teacherId);
    List<HomeworkSubmission> findByStudent_Id(Long studentId);
    List<HomeworkSubmission> findByStudent_IdAndHomework_SchoolClass_Teacher_Id(Long studentId, Long teacherId);
    boolean existsByHomework_Id(Long homeworkId);
    boolean existsByHomework_IdAndStudent_Id(Long homeworkId, Long studentId);
    long deleteByHomework_Id(Long homeworkId);
}
