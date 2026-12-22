# Required future changes

Changes the mobile app needs from other parts of the system, found while building the UI.

---

## 1. Send the operator's name with each incident

**Where:** backend (`demo/`)

**Why:** the designs show which operator is handling a citizen's incident (for example "SWAT-014 · 1.2 km away"
on My reports and "14:02 · SWAT-014" on the incident timeline). There are no unit codes in the
database, but every operator has a name in `users`. The incident response only sends `operatorId`, so the
citizen's app has no name to show.

**Change:**

1. `IncidentRepository`: in `findById`, `findByCitizen` and `findActiveByOperator`, join `users` to get the
   operator's name. Use a `LEFT JOIN`, because `PENDING` incidents have no operator:

   ```sql
   SELECT i.incident_id, i.citizen_id, i.operator_id,
          i.location_latitude, i.location_longitude,
          i.severity, i.description, i.status,
          i.reported_at, i.assigned_at, i.arrived_at, i.resolved_at,
          u.name AS operator_name
   FROM incident i
   LEFT JOIN users u ON u.user_id = i.operator_id
   WHERE ...
   ```

2. `Incident` record: add `String operatorName` after `operatorId`.
3. `IncidentResponse`: add `String operatorName` after `operatorId`, and pass `incident.operatorName()` in `from()`.

**Mobile side, when this lands:**

- `src/lib/types.ts`: add `operatorName: string | null` to `Incident`.
- `src/lib/api.ts` mock: fill `operatorName` from the mock users.
- Citizen screens show the operator's name where the designs show "SWAT-014". Until then, they leave it out.

**Not needed on the operator's own screens:** the operator's name comes back in the login response, so the
operator screen can show it already.

---

## 2. Let an operator go off duty after resolving

**Where:** database procedures (`db/init/03-procedure.sql`) and backend (`demo/`)

**Problem:** `resolve_incident` sets the operator to `AVAILABLE`, and `IncidentService.resolve` runs the
dispatcher straight after. While incidents are waiting, the operator is assigned a new one within
milliseconds, before they can tap "Go off duty". `PUT /api/operators/me/duty` then answers 409
"Cannot go off duty while handling an incident". While there are pending incidents, an operator can
never leave.

Two fixes. They work on their own or together.

### Fix A: "Resolve and go off duty" in one step (recommended)

The operator chooses when they resolve. The procedure sets `OFF_DUTY` instead of `AVAILABLE` in the same
transaction, so the dispatcher never sees them as available.

1. `resolve_incident`: add a third parameter and use it in step 5:

   ```sql
   CREATE PROCEDURE resolve_incident(
       IN p_incident_id VARCHAR(36),
       IN p_operator_id VARCHAR(36),
       IN p_go_off_duty BOOLEAN
   )
   ...
       -- 5. Free the operator, or take them off duty (the history trigger fires here)
       UPDATE operator
       SET status = IF(p_go_off_duty, 'OFF_DUTY', 'AVAILABLE')
       WHERE operator_id = p_operator_id AND status = 'BUSY';
   ```

2. `IncidentRepository.markResolved`: `CALL resolve_incident(:incidentId, :operatorId, :goOffDuty)` and
   pass the new `goOffDuty` parameter.
3. New DTO `ResolveRequest(Boolean goOffDuty)`. `IncidentController.resolve` takes
   `@RequestBody(required = false) ResolveRequest request`. A missing body or a missing field means `false`, so
   existing clients keep working.
4. `IncidentService.resolve(operatorId, incidentId, goOffDuty)` passes it through. Leave
   `dispatchRequester.requestDispatch()` as is: the incident's other candidates still need a sweep.

**Mobile side, when this lands:**

- `api.resolve(incidentId, { goOffDuty })` sends `{ "goOffDuty": true }` (and the mock does the same).
- The on scene sheet gets a second, secondary button, "Resolve and go off duty", under "Mark resolved". On
  success, the operator lands on the off duty sheet.

### Fix B: a short break after resolving

`assign_next_incident` skips operators who resolved an incident in the last N seconds. That gives them time
to tap "Go off duty" on the "Incident resolved" sheet. It doesn't delay operators who just went on duty,
because the check looks at resolved incidents, not at the status change.

1. `dispatch_config`: add `('RESOLVE_COOLDOWN_SEC', 30)` in the seed.
2. `assign_next_incident`: load it next to the aging rate, and add a condition to the plain read in step 2
   ("the try-th nearest available operator"):

   ```sql
   DECLARE v_cooldown DECIMAL(12,4) DEFAULT 0;
   ...
   SELECT config_value INTO v_cooldown
   FROM dispatch_config
   WHERE config_key = 'RESOLVE_COOLDOWN_SEC';
   ...
   SELECT o.operator_id INTO v_candidate
   FROM operator o
   WHERE o.status = 'AVAILABLE'
     AND NOT EXISTS (
         SELECT 1 FROM incident r
         WHERE r.operator_id = o.operator_id
           AND r.status = 'RESOLVED'
           AND r.resolved_at > NOW(3) - INTERVAL v_cooldown SECOND
     )
   ORDER BY ...
   ```

   An operator who is skipped gets work on the next dispatch run after the break. The scheduler sweeps every
   10 s (`app.dispatch.sweep-ms`), so the break really lasts between 30 and 40 s.

**Trade-off:** while every available operator is in their break, a new incident waits up to that long.
That's why fix A is the main fix and fix B is a safety net.

**Mobile side:** nothing to change. The "Incident resolved" sheet already has "Go off duty", and it would
then have time to work.
