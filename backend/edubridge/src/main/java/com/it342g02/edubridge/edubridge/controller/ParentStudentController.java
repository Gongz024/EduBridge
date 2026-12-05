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
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.service.ParentStudentService;

@RestController
@RequestMapping("/api/parent-students")
public class ParentStudentController {
    private final ParentStudentService service;

    public ParentStudentController(ParentStudentService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<ParentStudent> createParentStudent(@AuthenticationPrincipal User actor,
                                                             @RequestBody ParentStudent parentStudent) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createParentStudent(actor, parentStudent));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ParentStudent> getParentStudentById(@AuthenticationPrincipal User actor,
                                                              @PathVariable Long id) {
        ParentStudent found = service.getParentStudentById(actor, id);
        return found != null ? ResponseEntity.ok(found) : ResponseEntity.notFound().build();
    }

    @GetMapping
    public List<ParentStudent> getAllParentStudents(@AuthenticationPrincipal User actor,
                                                   @RequestParam(name = "parentId", required = false) Long parentId,
                                                   @RequestParam(name = "studentId", required = false) Long studentId) {
        return service.getAllParentStudents(actor, parentId, studentId);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ParentStudent> updateParentStudent(@AuthenticationPrincipal User actor,
                                                             @PathVariable Long id,
                                                             @RequestBody ParentStudent parentStudent) {
        ParentStudent updated = service.updateParentStudent(actor, id, parentStudent);
        return updated != null ? ResponseEntity.ok(updated) : ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteParentStudent(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.deleteParentStudent(actor, id) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
