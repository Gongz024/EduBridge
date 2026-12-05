package com.it342g02.edubridge.edubridge.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.it342g02.edubridge.edubridge.entity.Attendance;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.service.AttendanceService;

@RestController
@RequestMapping("/api/attendance")
public class AttendanceController {
    private final AttendanceService service;

    public AttendanceController(AttendanceService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<Attendance> createAttendance(@AuthenticationPrincipal User actor,
                                                       @RequestBody Attendance attendance) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createAttendance(actor, attendance));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Attendance> getAttendanceById(@AuthenticationPrincipal User actor,
                                                        @PathVariable Long id) {
        Attendance found = service.getAttendanceById(actor, id);
        return found != null ? ResponseEntity.ok(found) : ResponseEntity.notFound().build();
    }

    @GetMapping
    public List<Attendance> getAllAttendance(@AuthenticationPrincipal User actor,
                                             @RequestParam(name = "studentClassId", required = false) Long studentClassId) {
        return service.getAllAttendance(actor, studentClassId);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Attendance> updateAttendance(@AuthenticationPrincipal User actor,
                                                       @PathVariable Long id,
                                                       @RequestBody Attendance attendance) {
        Attendance updated = service.updateAttendance(actor, id, attendance);
        return updated != null ? ResponseEntity.ok(updated) : ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAttendance(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.deleteAttendance(actor, id) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
