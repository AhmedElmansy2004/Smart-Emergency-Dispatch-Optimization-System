package com.dispatch.operator;

import com.dispatch.common.exception.BadRequestException;
import com.dispatch.common.exception.ConflictException;
import com.dispatch.common.exception.NotFoundException;
import com.dispatch.dispatch.DispatchRequester;
import com.dispatch.incident.Incident;
import com.dispatch.incident.IncidentRepository;
import com.dispatch.operator.dto.DutyRequest;
import com.dispatch.operator.dto.LocationRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class OperatorService {
    private final OperatorRepository operatorRepository;
    private final IncidentRepository incidentRepository;
    private final DispatchRequester dispatchRequester;

    // only one write
    public Operator setDuty(String operatorId, DutyRequest request) {
        if (request.onDuty()) {
            if (request.latitude() == null || request.longitude() == null) {
                throw new BadRequestException("Location is required to go on duty");
            }
            int changed = operatorRepository.goOnDuty(operatorId, request.latitude(), request.longitude());
            if (changed == 0) {
                throw new ConflictException("Already on duty");
            }
            dispatchRequester.requestDispatch();
        } else {
            int changed = operatorRepository.goOffDuty(operatorId);
            if (changed == 0) {
                if (getMe(operatorId).status() == OperatorStatus.BUSY) {
                    throw new ConflictException("Cannot go off duty while handling an incident");
                }
                throw new ConflictException("Already off duty");
            }
        }
        return getMe(operatorId);
    }

    public Operator updateLocation(String operatorId, LocationRequest request) {
        int changed = operatorRepository.updateLocation(operatorId, request.latitude(), request.longitude());
        if (changed == 0) {
            throw new ConflictException("Go on duty before updating your location");
        }
        return getMe(operatorId);
    }

    public Operator getMe(String operatorId) {
        return operatorRepository.findById(operatorId)
                .orElseThrow(() -> new NotFoundException("Operator not found"));
    }

    public Optional<Incident> getAssignment(String operatorId) {
        return incidentRepository.findActiveByOperator(operatorId);
    }
}
