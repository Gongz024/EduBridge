package com.it342g02.edubridge.edubridge.service;

import java.util.List;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.FamilyLearningMission;
import com.it342g02.edubridge.edubridge.entity.MissionParticipation;
import com.it342g02.edubridge.edubridge.entity.ParentStudent;
import com.it342g02.edubridge.edubridge.entity.Role;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.FamilyLearningMissionRepository;
import com.it342g02.edubridge.edubridge.repository.MissionParticipationRepository;
import com.it342g02.edubridge.edubridge.repository.ParentStudentRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

// Parents record a completion for their own child; only the mission's class teacher reviews or removes it.
@Service
public class MissionParticipationService {
    private final MissionParticipationRepository repository;
    private final FamilyLearningMissionRepository missionRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final StudentClassRepository studentClassRepository;
    private final FamilyLearningMissionService missionService;

    public MissionParticipationService(MissionParticipationRepository repository,
                                       FamilyLearningMissionRepository missionRepository,
                                       ParentStudentRepository parentStudentRepository,
                                       StudentClassRepository studentClassRepository,
                                       FamilyLearningMissionService missionService) {
        this.repository = repository;
        this.missionRepository = missionRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.studentClassRepository = studentClassRepository;
        this.missionService = missionService;
    }

    public MissionParticipation createMissionParticipation(User actor, MissionParticipation participation) {
        if (actor == null || actor.getRole() != Role.PARENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only parents can record a mission completion.");
        }
        if (participation == null || participation.getMission() == null || participation.getMission().getId() == null
                || participation.getParentStudent() == null || participation.getParentStudent().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mission and child are required.");
        }
        ParentStudent link = parentStudentRepository.findById(participation.getParentStudent().getId())
                .filter(found -> Objects.equals(found.getParent().getId(), actor.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Child not found."));
        FamilyLearningMission mission = missionRepository.findById(participation.getMission().getId())
                .filter(found -> studentClassRepository.existsByStudent_IdAndSchoolClass_Id(
                        link.getStudent().getId(), found.getSchoolClass().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mission not found."));

        participation.setId(null);
        participation.setMission(mission);
        participation.setParentStudent(link);
        participation.setTeacherFeedback(null); // only the teacher writes feedback
        return repository.save(participation);
    }

    public MissionParticipation getMissionParticipationById(Long id) {
        return repository.findById(id).orElse(null);
    }

    public List<MissionParticipation> getAllMissionParticipations(Long missionId, Long parentStudentId) {
        if (missionId != null) {
            return repository.findByMission_Id(missionId);
        }
        if (parentStudentId != null) {
            return repository.findByParentStudent_Id(parentStudentId);
        }
        return repository.findAll();
    }

    /** The teacher's review: only the feedback changes. */
    public MissionParticipation updateMissionParticipation(User actor, Long id, MissionParticipation changes) {
        MissionParticipation existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        missionService.requireOwnedMission(actor, existing.getMission().getId());
        if (changes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Review details are required.");
        }
        existing.setTeacherFeedback(changes.getTeacherFeedback());
        return repository.save(existing);
    }

    public boolean deleteMissionParticipation(User actor, Long id) {
        MissionParticipation existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return false;
        }
        missionService.requireOwnedMission(actor, existing.getMission().getId());
        repository.delete(existing);
        return true;
    }
}
