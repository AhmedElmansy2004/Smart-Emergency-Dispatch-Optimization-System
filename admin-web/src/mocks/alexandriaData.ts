import type {
  AdminSnapshot,
  AdminStats,
  IncidentResponse,
  IncidentStatus,
  OperatorResponse,
  OperatorStatus,
  SeverityLevel,
  SimulationProfile
} from '../types/dispatch';

/** Deterministic PRNG so Alexandria baseline & stress layouts stay reproducible */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Approximate Alexandria Mediterranean shoreline latitude across San Stefano -> Sidi Bishr */
export function alexandriaCoastLat(lng: number): number {
  return 31.2462 + (lng - 29.968) * 0.68;
}

/** Clamp a coordinate onto dry Alexandria land inside the aligned loadTests 2 km × 2 km operational zone */
export function clampToAlexandriaLand(lat: number, lng: number): { lat: number; lng: number } {
  const clampedLng = Math.min(29.99325, Math.max(29.97225, lng));
  const maxLandLat = Math.min(31.25221, alexandriaCoastLat(clampedLng) - 0.0020);
  const clampedLat = Math.min(maxLandLat, Math.max(31.23221, lat));
  return {
    lat: Number(clampedLat.toFixed(5)),
    lng: Number(clampedLng.toFixed(5))
  };
}

const DISTRICTS: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Louran', lat: 31.2422, lng: 29.9828 },
  { name: 'San Stefano', lat: 31.2448, lng: 29.9742 },
  { name: 'Victoria', lat: 31.2478, lng: 29.9896 },
  { name: 'Janaklis', lat: 31.2368, lng: 29.9776 },
  { name: 'El-Saraya', lat: 31.2496, lng: 29.9852 },
  { name: 'Sidi Bishr', lat: 31.2485, lng: 29.9922 },
  { name: 'Bakos', lat: 31.2342, lng: 29.9864 }
];

const STRESS_500_CHAR_DESCRIPTION =
  'Major multi-block power substation explosion and structural fire spreading across Sidi Gaber and Sporting tram corridor near El-Horreya Ave; dense smoke reducing visibility to under 10 meters, multiple commuter trams halted on eastbound tracks, secondary transformer arcing reported beside pedestrian overpass, urgent need for simultaneous fire suppression, trauma triage, and traffic perimeter isolation across six adjacent intersections while automated MySQL priority dispatch coordinates fleet surge.';

const SAMPLE_DESCRIPTIONS = [
  'Multi-vehicle collision blocking El-Geish Corniche eastbound lane.',
  'Residential gas leak reported inside ground-floor bakery near tram stop.',
  'Pedestrian struck at signalized crosswalk, conscious with leg trauma.',
  'Fallen palm tree obstructing right lane along El-Horreya Ave.',
  'Commercial kitchen fire alarm triggered with visible roof smoke.',
  'Acute chest pain call from fourth-floor clinic waiting area.',
  'Traffic signal outage causing severe gridlock at Smouha roundabout.',
  'Water pipe burst flooding intersection approach and side street.'
];

function minsAgo(mins: number, baseMs: number): string {
  return new Date(baseMs - mins * 60_000).toISOString();
}

export function buildAlexandriaSnapshot(profile: SimulationProfile, nowMs: number = Date.now()): AdminSnapshot {
  const rand = mulberry32(profile === 'stress' ? 99842 : 4091);

  if (profile === 'baseline') {
    // Showcase incidents matching Penpot Screen B + both Phase 2 demo edge cases
    const coreIncidents: IncidentResponse[] = [
      {
        incidentId: 'INC-4091',
        citizenId: 'CIT-1102',
        operatorId: 'SWAT-014',
        latitude: 31.2422,
        longitude: 29.9828,
        severity: 5,
        description: 'Multi-vehicle collision blocking Corniche eastbound near Louran tram intersection.',
        status: 'ASSIGNED',
        reportedAt: minsAgo(5, nowMs),
        assignedAt: minsAgo(4.5, nowMs),
        arrivedAt: null,
        resolvedAt: null,
        district: 'Louran',
        etaSeconds: 26
      },
      {
        incidentId: 'INC-4089',
        citizenId: 'CIT-1084',
        operatorId: null,
        latitude: 31.2372,
        longitude: 29.9766,
        severity: 4,
        description: 'Electrical transformer fire outside Janaklis tram depot entrance.',
        status: 'PENDING',
        reportedAt: minsAgo(5, nowMs),
        assignedAt: null,
        arrivedAt: null,
        resolvedAt: null,
        district: 'Janaklis'
      },
      {
        incidentId: 'INC-4088',
        citizenId: 'CIT-1071',
        operatorId: 'MED-019',
        latitude: 31.2478,
        longitude: 29.9892,
        severity: 4,
        description: 'Cardiac arrest reported at Victoria medical complex main lobby.',
        status: 'ASSIGNED',
        reportedAt: minsAgo(3, nowMs),
        assignedAt: minsAgo(2.6, nowMs),
        arrivedAt: null,
        resolvedAt: null,
        district: 'Victoria',
        etaSeconds: 34
      },
      {
        incidentId: 'INC-4087',
        citizenId: 'CIT-1063',
        operatorId: 'ENG-005',
        latitude: 31.2442,
        longitude: 29.9752,
        severity: 3,
        description: 'Water main rupture flooding El-Horreya Ave westbound lanes near San Stefano.',
        status: 'ARRIVED',
        reportedAt: minsAgo(2, nowMs),
        assignedAt: minsAgo(1.7, nowMs),
        arrivedAt: minsAgo(0.6, nowMs),
        resolvedAt: null,
        district: 'San Stefano'
      },
      {
        incidentId: 'INC-4086',
        citizenId: 'CIT-1052',
        operatorId: null,
        latitude: 31.2348,
        longitude: 29.9854,
        severity: 2,
        description: 'Minor fender collision at Bakos roundabout, no injuries reported.',
        status: 'PENDING',
        reportedAt: minsAgo(1, nowMs),
        assignedAt: null,
        arrivedAt: null,
        resolvedAt: null,
        district: 'Bakos'
      }
    ];

    const extraIncidents: IncidentResponse[] = [];
    for (let i = 0; i < 14; i++) {
      const dist = DISTRICTS[(i + 2) % DISTRICTS.length];
      const pt = clampToAlexandriaLand(dist.lat + (rand() - 0.5) * 0.007, dist.lng + (rand() - 0.5) * 0.009);
      const sev = (i < 3 ? 4 : i < 7 ? 3 : i < 11 ? 2 : 1) as SeverityLevel;
      const status: IncidentStatus = i < 2 ? 'PENDING' : i < 10 ? 'ASSIGNED' : 'ARRIVED';
      const opId = status === 'PENDING' ? null : `UNIT-${String(24 + i).padStart(3, '0')}`;
      extraIncidents.push({
        incidentId: `INC-${4085 - i}`,
        citizenId: `CIT-${1040 - i}`,
        operatorId: opId,
        latitude: pt.lat,
        longitude: pt.lng,
        severity: sev,
        description: SAMPLE_DESCRIPTIONS[i % SAMPLE_DESCRIPTIONS.length],
        status,
        reportedAt: minsAgo(1 + Math.floor(rand() * 4), nowMs),
        assignedAt: opId ? minsAgo(1, nowMs) : null,
        arrivedAt: status === 'ARRIVED' ? minsAgo(0.4, nowMs) : null,
        resolvedAt: null,
        district: dist.name,
        etaSeconds: status === 'ASSIGNED' ? 28 + Math.floor(rand() * 55) : undefined
      });
    }

    const incidents = [...coreIncidents, ...extraIncidents];

    // Core showcase operators demonstrating BOTH Phase 2 demo edge cases:
    // 1) SWAT-014 (assigned to INC-4091) & MED-022 (free nearby) straddling INC-4091
    // 2) MED-008 (free) positioned between simultaneous INC-4089 (S4) & INC-4086 (S2)
    const coreOperators: OperatorResponse[] = [
      { operatorId: 'SWAT-014', callsign: 'SWAT-014', status: 'BUSY', latitude: 31.2452, longitude: 29.9788, assignedIncidentId: 'INC-4091' },
      { operatorId: 'MED-022', callsign: 'MED-022', status: 'AVAILABLE', latitude: 31.2418, longitude: 29.9876, assignedIncidentId: null },
      { operatorId: 'MED-008', callsign: 'MED-008', status: 'AVAILABLE', latitude: 31.2362, longitude: 29.9808, assignedIncidentId: null },
      { operatorId: 'MED-019', callsign: 'MED-019', status: 'BUSY', latitude: 31.2468, longitude: 29.9862, assignedIncidentId: 'INC-4088' },
      { operatorId: 'ENG-005', callsign: 'ENG-005', status: 'BUSY', latitude: 31.2442, longitude: 29.9753, assignedIncidentId: 'INC-4087' }
    ];

    const operators: OperatorResponse[] = [...coreOperators];
    const targetAvail = 62;
    const targetBusy = 34;
    let availCount = coreOperators.filter((o) => o.status === 'AVAILABLE').length;
    let busyCount = coreOperators.filter((o) => o.status === 'BUSY').length;

    for (let i = operators.length; i < 100; i++) {
      const dist = DISTRICTS[i % DISTRICTS.length];
      const pt = clampToAlexandriaLand(dist.lat + (rand() - 0.5) * 0.009, dist.lng + (rand() - 0.5) * 0.012);
      let status: OperatorStatus = 'OFF_DUTY';
      if (availCount < targetAvail) {
        status = 'AVAILABLE';
        availCount++;
      } else if (busyCount < targetBusy) {
        status = 'BUSY';
        busyCount++;
      }
      const prefix = i % 3 === 0 ? 'MED' : i % 3 === 1 ? 'SWAT' : 'ENG';
      const id = `${prefix}-${String(i + 1).padStart(3, '0')}`;
      operators.push({
        operatorId: id,
        callsign: id,
        status,
        latitude: pt.lat,
        longitude: pt.lng,
        assignedIncidentId: null
      });
    }

    const stats: AdminStats = {
      avgResponseSec: 38,
      minResponseSec: 14,
      maxResponseSec: 102,
      incidentsPerHour: 48,
      incidentsPerHourDelta: '+6 vs prior hr',
      unitUtilizationPct: 64.2,
      availableUnits: 62,
      busyUnits: 34,
      offDutyUnits: 4,
      totalUnits: 100,
      activeIncidents: incidents.length,
      pendingIncidents: incidents.filter((x) => x.status === 'PENDING').length,
      assignedIncidents: incidents.filter((x) => x.status === 'ASSIGNED').length,
      arrivedIncidents: incidents.filter((x) => x.status === 'ARRIVED').length,
      resolvedLastHour: 29,
      highSeverityCount: incidents.filter((x) => x.severity >= 4).length
    };

    return { stats, incidents, operators, syncedAt: new Date(nowMs).toISOString() };
  }

  // STRESS PROFILE: 500 operators (1 free / 499 busy -> 99.8% util), 1,428 active queue incidents (5,000 total load)
  const stressTop: IncidentResponse[] = [
    {
      incidentId: 'INC-99842',
      citizenId: 'CIT-88412',
      operatorId: null,
      latitude: 31.2422,
      longitude: 29.9828,
      severity: 5,
      description: STRESS_500_CHAR_DESCRIPTION,
      status: 'PENDING',
      reportedAt: minsAgo(19, nowMs),
      assignedAt: null,
      arrivedAt: null,
      resolvedAt: null,
      district: 'Louran'
    },
    {
      incidentId: 'INC-99841',
      citizenId: 'CIT-88390',
      operatorId: null,
      latitude: 31.2448,
      longitude: 29.9742,
      severity: 5,
      description: 'Coastal storm surge flooding El-Geish Corniche tunnel near San Stefano; 18 vehicles stranded.',
      status: 'PENDING',
      reportedAt: minsAgo(16, nowMs),
      assignedAt: null,
      arrivedAt: null,
      resolvedAt: null,
      district: 'San Stefano'
    },
    {
      incidentId: 'INC-99840',
      citizenId: 'CIT-88354',
      operatorId: 'MED-019',
      latitude: 31.2478,
      longitude: 29.9892,
      severity: 4,
      description: 'Cardiac arrest reported at Victoria medical complex main lobby.',
      status: 'ASSIGNED',
      reportedAt: minsAgo(15, nowMs),
      assignedAt: minsAgo(11, nowMs),
      arrivedAt: null,
      resolvedAt: null,
      district: 'Victoria',
      etaSeconds: 74
    }
  ];

  const stressIncidents: IncidentResponse[] = [...stressTop];
  for (let i = 0; i < 1425; i++) {
    const dist = DISTRICTS[i % 5];
    const spread = i % 3 === 0 ? 0.0028 : 0.0055;
    const pt = clampToAlexandriaLand(dist.lat + (rand() - 0.5) * spread, dist.lng + (rand() - 0.5) * spread * 1.25);
    const sev = (i < 240 ? 5 : i < 610 ? 4 : i < 950 ? 3 : i < 1220 ? 2 : 1) as SeverityLevel;
    const status: IncidentStatus = i < 382 ? 'PENDING' : i < 1100 ? 'ASSIGNED' : 'ARRIVED';
    const opId = status === 'PENDING' ? null : `UNIT-${String((i % 499) + 1).padStart(3, '0')}`;
    stressIncidents.push({
      incidentId: `INC-${99839 - i}`,
      citizenId: `CIT-${88300 - i}`,
      operatorId: opId,
      latitude: pt.lat,
      longitude: pt.lng,
      severity: sev,
      description: SAMPLE_DESCRIPTIONS[i % SAMPLE_DESCRIPTIONS.length],
      status,
      reportedAt: minsAgo(1 + Math.floor(rand() * 14), nowMs),
      assignedAt: opId ? minsAgo(1 + Math.floor(rand() * 4), nowMs) : null,
      arrivedAt: status === 'ARRIVED' ? minsAgo(0.5, nowMs) : null,
      resolvedAt: null,
      district: dist.name
    });
  }

  const stressOperators: OperatorResponse[] = [];
  for (let i = 0; i < 500; i++) {
    const dist = DISTRICTS[i % DISTRICTS.length];
    const pt = clampToAlexandriaLand(dist.lat + (rand() - 0.5) * 0.009, dist.lng + (rand() - 0.5) * 0.012);
    const prefix = i % 3 === 0 ? 'MED' : i % 3 === 1 ? 'SWAT' : 'ENG';
    const id = `${prefix}-${String(i + 1).padStart(3, '0')}`;
    stressOperators.push({
      operatorId: id,
      callsign: id,
      status: i === 0 ? 'AVAILABLE' : 'BUSY',
      latitude: pt.lat,
      longitude: pt.lng,
      assignedIncidentId: i === 0 ? null : `INC-${99840 - (i % 600)}`
    });
  }

  const stressStats: AdminStats = {
    avgResponseSec: 167,
    minResponseSec: 41,
    maxResponseSec: 862,
    incidentsPerHour: 4892,
    incidentsPerHourDelta: 'Peak stress load',
    unitUtilizationPct: 99.8,
    availableUnits: 1,
    busyUnits: 499,
    offDutyUnits: 0,
    totalUnits: 500,
    activeIncidents: stressIncidents.length,
    pendingIncidents: stressIncidents.filter((x) => x.status === 'PENDING').length,
    assignedIncidents: stressIncidents.filter((x) => x.status === 'ASSIGNED').length,
    arrivedIncidents: stressIncidents.filter((x) => x.status === 'ARRIVED').length,
    resolvedLastHour: 3572,
    highSeverityCount: stressIncidents.filter((x) => x.severity >= 4).length
  };

  return {
    stats: stressStats,
    incidents: stressIncidents,
    operators: stressOperators,
    syncedAt: new Date(nowMs).toISOString()
  };
}
