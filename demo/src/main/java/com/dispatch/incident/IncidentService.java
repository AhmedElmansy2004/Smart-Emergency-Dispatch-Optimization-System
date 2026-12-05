package com.dispatch.incident;

import com.dispatch.common.exception.ConflictException;
import com.dispatch.common.exception.NotFoundException;
import com.dispatch.dispatch.DispatchRequester;
import com.dispatch.incident.dto.ReportIncidentRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class IncidentService {
    private final  IncidentRepository incidentRepository;
    private final DispatchRequester dispatchRequester;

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

    public Incident resolve(String operatorId, String incidentId) {
        try {
            incidentRepository.markResolved(incidentId, operatorId);
        } catch (DataAccessException e) {
            throw translateResolveError(e);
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

    private RuntimeException translateResolveError(DataAccessException e) {
        String message = e.getMostSpecificCause().getMessage();
        if (message.contains("Incident not found") || message.contains("not assigned to this operator")) {
            return new NotFoundException("Incident not found");
        }
        if (message.contains("must be ARRIVED")) {
            return new ConflictException("Cannot resolve an incident that is not ARRIVED");
        }
        return e;
    }
}
