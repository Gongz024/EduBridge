package com.it342g02.edubridge.edubridge.controller;

import java.sql.SQLException;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class ApiExceptionHandler {
    private static final Logger logger = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handleResponseStatus(ResponseStatusException exception) {
        String message = exception.getReason() == null
                ? exception.getStatusCode().toString()
                : exception.getReason();
        return ResponseEntity.status(exception.getStatusCode()).body(Map.of("message", message));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> handleInvalidRequestBody() {
        return ResponseEntity.badRequest().body(Map.of("message", "The request body is invalid."));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> handleDataConflict(DataIntegrityViolationException exception) {
        SQLException sqlException = findSqlException(exception);
        if (sqlException == null) {
            logger.warn("Database integrity violation without SQL details.");
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message",
                            "The change conflicts with a data constraint. Verify required fields and related records."));
        }

        logger.warn("Database integrity violation (SQLState={}, errorCode={}).",
                sqlException.getSQLState(), sqlException.getErrorCode());
        return switch (sqlException.getErrorCode()) {
            case 1062 -> ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "A record with the same unique value already exists."));
            case 1048 -> ResponseEntity.badRequest()
                    .body(Map.of("message", "A required field is missing."));
            case 1451 -> ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "This record is still referenced and cannot be changed."));
            case 1452 -> ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "A referenced record is no longer available. Refresh and try again."));
            default -> ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message",
                            "The change conflicts with a data constraint. Verify required fields and related records."));
        };
    }

    private SQLException findSqlException(Throwable exception) {
        Throwable current = exception;
        while (current != null) {
            if (current instanceof SQLException sqlException) {
                return sqlException;
            }
            if (current.getCause() == current) {
                break;
            }
            current = current.getCause();
        }
        return null;
    }
}
