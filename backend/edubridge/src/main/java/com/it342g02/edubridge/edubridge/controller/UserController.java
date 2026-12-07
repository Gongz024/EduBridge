package com.it342g02.edubridge.edubridge.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.service.UserService;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService service;

    public UserController(UserService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<User> createUser(@AuthenticationPrincipal User actor, @RequestBody User user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.provisionUser(actor, user));
    }

    @GetMapping("/{id}")
    public ResponseEntity<User> getUserById(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        User found = service.getUserById(actor, id);
        return found != null ? ResponseEntity.ok(found) : ResponseEntity.notFound().build();
    }

    @GetMapping
    public List<User> getAllUsers(@AuthenticationPrincipal User actor,
                                  @RequestParam(name = "role", required = false) Role role) {
        // teachers pick students to enroll and parents to link to them
        if (actor == null || actor.getRole() != Role.TEACHER || (role != Role.STUDENT && role != Role.PARENT)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only teachers can list student and parent accounts.");
        }
        return service.getAllUsers(role);
    }

    @PutMapping("/{id}")
    public ResponseEntity<User> updateUser(@AuthenticationPrincipal User actor,
                                           @PathVariable Long id,
                                           @RequestBody User user) {
        User updated = service.updateUser(actor, id, user);
        return updated != null ? ResponseEntity.ok(updated) : ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.deleteUser(actor, id) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
