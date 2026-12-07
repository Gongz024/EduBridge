package com.it342g02.edubridge.edubridge.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.FamilyLearningMission;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.FamilyLearningMissionRepository;

// Missions belong to one class; only that class's teacher may create, change or delete them.
@Service
public class FamilyLearningMissionService {
    private final FamilyLearningMissionRepository repository;
    private final SchoolClassService schoolClassService;

    public FamilyLearningMissionService(FamilyLearningMissionRepository repository,
                                        SchoolClassService schoolClassService) {
        this.repository = repository;
        this.schoolClassService = schoolClassService;
    }

    public FamilyLearningMission createFamilyLearningMission(User actor, FamilyLearningMission mission) {
        validate(mission);
        if (mission.getSchoolClass() == null || mission.getSchoolClass().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose the class this mission is for.");
        }
        mission.setSchoolClass(schoolClassService.requireOwnedClass(actor, mission.getSchoolClass().getId()));
        mission.setId(null);
        mission.setTitle(mission.getTitle().trim());
        if (mission.getPoints() == null) mission.setPoints(0);
        if (mission.getStatus() == null || mission.getStatus().isBlank()) mission.setStatus("ACTIVE");
        return repository.save(mission);
    }

    public FamilyLearningMission getFamilyLearningMissionById(Long id) {
        return repository.findById(id).orElse(null);
    }

    public List<FamilyLearningMission> getAllFamilyLearningMissions(Long classId) {
        if (classId != null) {
            return repository.findBySchoolClass_Id(classId);
        }
        return repository.findAll();
    }

    public FamilyLearningMission updateFamilyLearningMission(User actor, Long id, FamilyLearningMission changes) {
        FamilyLearningMission existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        schoolClassService.requireOwnedClass(actor, existing.getSchoolClass().getId());
        validate(changes);
        // the class and creation time stay fixed
        existing.setTitle(changes.getTitle().trim());
        existing.setDescription(changes.getDescription());
        existing.setLearningObjective(changes.getLearningObjective());
        existing.setInstructions(changes.getInstructions());
        existing.setDueDate(changes.getDueDate());
        if (changes.getPoints() != null) existing.setPoints(changes.getPoints());
        if (changes.getStatus() != null && !changes.getStatus().isBlank()) existing.setStatus(changes.getStatus());
        return repository.save(existing);
    }

    public boolean deleteFamilyLearningMission(User actor, Long id) {
        FamilyLearningMission existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return false;
        }
        schoolClassService.requireOwnedClass(actor, existing.getSchoolClass().getId());
        repository.delete(existing);
        return true;
    }

    /** The mission, if it is in one of the actor's own classes; otherwise 404 (or 403 for non-teachers). */
    public FamilyLearningMission requireOwnedMission(User actor, Long missionId) {
        FamilyLearningMission mission = missionId == null ? null : repository.findById(missionId).orElse(null);
        if (mission == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Mission not found.");
        }
        schoolClassService.requireOwnedClass(actor, mission.getSchoolClass().getId());
        return mission;
    }

    private void validate(FamilyLearningMission mission) {
        if (mission == null || mission.getTitle() == null || mission.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A mission title is required.");
        }
        if (mission.getDueDate() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A due date is required.");
        }
        if (mission.getPoints() != null && mission.getPoints() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Points cannot be negative.");
        }
    }
}
