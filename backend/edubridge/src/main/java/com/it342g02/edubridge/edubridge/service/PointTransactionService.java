package com.it342g02.edubridge.edubridge.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.it342g02.edubridge.edubridge.entity.FamilyLearningMission;
import com.it342g02.edubridge.edubridge.entity.PointTransaction;
import com.it342g02.edubridge.edubridge.entity.User;
import com.it342g02.edubridge.edubridge.repository.PointTransactionRepository;
import com.it342g02.edubridge.edubridge.repository.StudentClassRepository;

// Points are awarded for a mission, by that mission's class teacher, to a student enrolled in the class.
@Service
public class PointTransactionService {
    private final PointTransactionRepository repository;
    private final StudentClassRepository studentClassRepository;
    private final FamilyLearningMissionService missionService;

    public PointTransactionService(PointTransactionRepository repository,
                                   StudentClassRepository studentClassRepository,
                                   FamilyLearningMissionService missionService) {
        this.repository = repository;
        this.studentClassRepository = studentClassRepository;
        this.missionService = missionService;
    }

    public PointTransaction createPointTransaction(User actor, PointTransaction transaction) {
        if (transaction == null || transaction.getMission() == null || transaction.getUser() == null
                || transaction.getUser().getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A mission and student are required.");
        }
        FamilyLearningMission mission = missionService.requireOwnedMission(actor, transaction.getMission().getId());
        if (!studentClassRepository.existsByStudent_IdAndSchoolClass_Id(
                transaction.getUser().getId(), mission.getSchoolClass().getId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Student not found in this mission's class.");
        }
        if (transaction.getPoints() == null || transaction.getPoints() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Points must be zero or more.");
        }
        transaction.setId(null);
        transaction.setMission(mission);
        return repository.save(transaction);
    }

    public PointTransaction getPointTransactionById(Long id) {
        return repository.findById(id).orElse(null);
    }

    public List<PointTransaction> getAllPointTransactions(Long userId, Long missionId) {
        if (userId != null) {
            return repository.findByUser_Id(userId);
        }
        if (missionId != null) {
            return repository.findByMission_Id(missionId);
        }
        return repository.findAll();
    }

    /** Only the points and reason change; the student and mission stay fixed. */
    public PointTransaction updatePointTransaction(User actor, Long id, PointTransaction changes) {
        PointTransaction existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return null;
        }
        requireOwnedTransaction(actor, existing);
        if (changes == null || changes.getPoints() == null || changes.getPoints() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Points must be zero or more.");
        }
        existing.setPoints(changes.getPoints());
        existing.setReason(changes.getReason());
        return repository.save(existing);
    }

    public boolean deletePointTransaction(User actor, Long id) {
        PointTransaction existing = repository.findById(id).orElse(null);
        if (existing == null) {
            return false;
        }
        requireOwnedTransaction(actor, existing);
        repository.delete(existing);
        return true;
    }

    private void requireOwnedTransaction(User actor, PointTransaction transaction) {
        if (transaction.getMission() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Point record not found.");
        }
        missionService.requireOwnedMission(actor, transaction.getMission().getId());
    }
}
