package com.dispatch.incident;

import com.dispatch.common.exception.ConflictException;
import com.dispatch.common.exception.NotFoundException;
import com.dispatch.dispatch.DispatchRequester;
import com.dispatch.incident.dto.ReportIncidentRequest;
import com.dispatch.operator.OperatorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class IncidentService {
    private final  IncidentRepository incidentRepository;
    private final DispatchRequester dispatchRequester;
    private final OperatorRepository operatorRepository;

    public Incident report(String citizenId, ReportIncidentRequest request) {
        String id = UUID.randomUUID().toString();
        incidentRepository.insertIncident(id, citizenId,
                request.latitude(), request.longitude(),
                request.severity(), request.description());

        dispatchRequester.requestDispatch();

        return incidentRepository.findById(id).orElseThrow();
    }

    public List<Incident> getMine(String citizenId) {
        return incidentRepository.findByCitizen(citizenId);
    }

    public Incident arrive(String operatorId, String incidentId) {
        int changed = incidentRepository.markArrived(incidentId, operatorId);

        if (changed == 0) {
            throw explainFailure(incidentId, operatorId, IncidentStatus.ASSIGNED, "arrive at");
        }
        return incidentRepository.findById(incidentId).orElseThrow();
    }

    @Transactional
    public Incident resolve(String operatorId, String incidentId) {
        int changed = incidentRepository.markResolved(incidentId, operatorId);
        if (changed == 0) {
            throw explainFailure(incidentId, operatorId, IncidentStatus.ARRIVED, "resolve");
        }

        int changedOp = operatorRepository.setAvailable(operatorId);
        if (changedOp == 0) {
            throw new IllegalStateException("Operator " + operatorId + " was not BUSY");
        }

        dispatchRequester.requestDispatch();
        return incidentRepository.findById(incidentId).orElseThrow();
    }

    private RuntimeException explainFailure(String incidentId, String operatorId, IncidentStatus stat, String action) {
        Incident incident = incidentRepository.findById(incidentId).orElse(null);
        if (incident == null || !operatorId.equals(incident.operatorId())) {
            return new NotFoundException("Incident not found");
        }
        return new ConflictException("Cannot " + action + " an incident that is "
                + incident.status() + " (must be " + stat + ")");
    }
}
