package com.it342g02.edubridge.edubridge.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import com.it342g02.edubridge.edubridge.entity.Grade;

@Repository
public interface GradeRepository extends JpaRepository<Grade, Long> {
    List<Grade> findByStudentClass_Id(Long studentClassId);
    List<Grade> findByStudentClass_Student_Id(Long studentId);
    List<Grade> findByStudentClass_Student_IdIn(List<Long> studentIds);
    List<Grade> findByStudentClass_SchoolClass_Teacher_Id(Long teacherId);
}
