# Required future changes

Changes the mobile app needs from other parts of the system, found while building the UI.

---

## 1. Optional: a short break after resolving

**Where:** database procedures (`db/init/03-procedure.sql`)

"Resolve and go off duty" on the on scene sheet already lets an operator leave while incidents are waiting.
"Go off duty" on the "Incident resolved" sheet still usually fails then (409), because dispatch assigns the
operator a new incident within milliseconds of "Mark resolved".

`assign_next_incident` could skip operators who resolved an incident in the last N seconds. That gives them time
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
That's why it's optional: "Resolve and go off duty" already covers the case.

**Mobile side:** nothing to change. The "Incident resolved" sheet already has "Go off duty", and it would
then have time to work.
