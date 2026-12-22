import { duration, timeAgo } from '@/lib/format';
import type { Incident, IncidentStatus } from '@/lib/types';
import type { Tone } from '@/theme';

/** How each status is shown to the citizen (Penpot "Citizen / 03 My reports"). */
export const STATUS_PILL: Record<IncidentStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Waiting for a unit', tone: 'amber' },
  ASSIGNED: { label: 'Unit on the way', tone: 'blue' },
  ARRIVED: { label: 'Unit on scene', tone: 'blue' },
  RESOLVED: { label: 'Resolved', tone: 'green' },
};

export const isActive = (incident: Incident) => incident.status !== 'RESOLVED';

/**
 * The line under the description, from the timestamps. Blue while a unit is involved, like Penpot.
 * Penpot shows a unit code ("SWAT-014"); the operator's name takes its place. Distance and ETA are left
 * out: the backend doesn't send the operator's location to citizens.
 */
export function statusLine(incident: Incident, now: number): { text: string; highlight: boolean } {
  const unit = (event: string) => (incident.operatorName ? `${incident.operatorName} · ${event}` : `Unit ${event}`);
  switch (incident.status) {
    case 'PENDING':
      return { text: `Reported ${timeAgo(incident.reportedAt, now)}`, highlight: false };
    case 'ASSIGNED':
      return { text: unit(`assigned ${timeAgo(incident.assignedAt ?? incident.reportedAt, now)}`), highlight: true };
    case 'ARRIVED':
      return { text: unit(`arrived ${timeAgo(incident.arrivedAt ?? incident.reportedAt, now)}`), highlight: true };
    case 'RESOLVED':
      return {
        text: incident.resolvedAt ? `Resolved in ${duration(incident.reportedAt, incident.resolvedAt)}` : 'Resolved',
        highlight: false,
      };
  }
}
