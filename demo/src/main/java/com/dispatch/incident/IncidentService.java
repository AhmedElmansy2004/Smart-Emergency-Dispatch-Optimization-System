package com.dispatch.incident;

import com.dispatch.dispatch.DispatchRequester;
import com.dispatch.incident.dto.ReportIncidentRequest;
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
}
