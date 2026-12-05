package com.it342g02.edubridge.edubridge.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import com.it342g02.edubridge.edubridge.entity.Attendance;

@Repository
public interface AttendanceRepository extends JpaRepository<Attendance, Long> {
    List<Attendance> findByStudentClass_Id(Long studentClassId);
    List<Attendance> findByStudentClass_IdAndAttendanceDateOrderByIdAsc(Long studentClassId, LocalDate attendanceDate);
    List<Attendance> findByStudentClass_Student_Id(Long studentId);
    List<Attendance> findByStudentClass_Student_IdIn(List<Long> studentIds);
    List<Attendance> findByStudentClass_SchoolClass_Teacher_Id(Long teacherId);
}
