package com.it342g02.edubridge.edubridge.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import com.it342g02.edubridge.edubridge.entity.LessonProgress;

@Repository
public interface LessonProgressRepository extends JpaRepository<LessonProgress, Long> {
    List<LessonProgress> findByLesson_Id(Long lessonId);
    List<LessonProgress> findByStudent_Id(Long studentId);
    List<LessonProgress> findByLesson_IdAndStudent_Id(Long lessonId, Long studentId);
    List<LessonProgress> findByLesson_SchoolClass_Teacher_Id(Long teacherId);
    List<LessonProgress> findByLesson_SchoolClass_Teacher_IdAndStudent_Id(Long teacherId, Long studentId);
    void deleteByLesson_Id(Long lessonId);
}
