package com.it342g02.edubridge.edubridge.controller;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.it342g02.edubridge.edubridge.entity.EnrollmentRequest;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.service.EnrollmentRequestService;

@RestController
@RequestMapping("/api/enrollment-requests")
public class EnrollmentRequestController {
    private final EnrollmentRequestService service;

    public EnrollmentRequestController(EnrollmentRequestService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<EnrollmentRequest> request(@AuthenticationPrincipal User actor,
                                                     @RequestBody EnrollmentRequest body) {
        Long classId = body.getSchoolClass() == null ? null : body.getSchoolClass().getId();
        return ResponseEntity.status(HttpStatus.CREATED).body(service.request(actor, classId));
    }

    @GetMapping
    public List<EnrollmentRequest> list(@AuthenticationPrincipal User actor,
                                        @RequestParam(name = "classId", required = false) Long classId) {
        return service.list(actor, classId);
    }

    @PostMapping("/{id}/accept")
    public EnrollmentRequest accept(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.respond(actor, id, true);
    }

    @PostMapping("/{id}/reject")
    public EnrollmentRequest reject(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.respond(actor, id, false);
    }
}
