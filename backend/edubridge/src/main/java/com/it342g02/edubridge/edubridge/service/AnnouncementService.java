package com.it342g02.edubridge.edubridge.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.Announcement;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.AnnouncementRepository;

// Announcements always belong to one class; only that class's teacher may post, edit or delete them.
@Service
public class AnnouncementService {
    private static final int MAX_TITLE_LENGTH = 255;

    private final AnnouncementRepository repository;
    private final SchoolClassService schoolClassService;

    public AnnouncementService(AnnouncementRepository repository, SchoolClassService schoolClassService) {
        this.repository = repository;
        this.schoolClassService = schoolClassService;
    }

    public Announcement createAnnouncement(User actor, Announcement announcement) {
        validate(announcement);
        announcement.setSchoolClass(schoolClassService.requireOwnedClass(actor, announcement.getSchoolClass().getId()));
        announcement.setId(null);
        announcement.setTitle(announcement.getTitle().trim());
        announcement.setMessage(announcement.getMessage().trim());
        return repository.save(announcement);
    }

    public Announcement getAnnouncementById(Long id) {
        return repository.findById(id).orElse(null);
    }

    public List<Announcement> getAllAnnouncements(Long classId) {
        if (classId != null) {
            return repository.findBySchoolClass_Id(classId);
        }
        return repository.findAll();
    }

    public Announcement updateAnnouncement(User actor, Long id, Announcement changes) {
        Announcement existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        schoolClassService.requireOwnedClass(actor, existing.getSchoolClass().getId());
        if (changes == null || changes.getTitle() == null || changes.getMessage() == null
                || changes.getTitle().isBlank() || changes.getMessage().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A title and message are required.");
        }
        // the class stays fixed: an announcement cannot be moved to another class
        existing.setTitle(changes.getTitle().trim());
        existing.setMessage(changes.getMessage().trim());
        existing.setPriority(changes.getPriority());
        return repository.save(existing);
    }

    public boolean deleteAnnouncement(User actor, Long id) {
        Announcement existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return false;
        }
        schoolClassService.requireOwnedClass(actor, existing.getSchoolClass().getId());
        repository.delete(existing);
        return true;
    }

    private void validate(Announcement announcement) {
        if (announcement == null || announcement.getSchoolClass() == null
                || announcement.getSchoolClass().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose the class this announcement is for.");
        }
        if (announcement.getTitle() == null || announcement.getTitle().isBlank()
                || announcement.getMessage() == null || announcement.getMessage().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A title and message are required.");
        }
        if (announcement.getTitle().trim().length() > MAX_TITLE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The title cannot exceed 255 characters.");
        }
    }
}
