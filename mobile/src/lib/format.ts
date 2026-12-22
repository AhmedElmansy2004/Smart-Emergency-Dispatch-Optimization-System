/** Display formatting for IDs, times and durations. Times come from the server as UTC ISO strings. */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Short, readable incident code: "INC-9A1E" from the first characters of the UUID. */
export function incidentCode(incidentId: string): string {
  return `INC-${incidentId.replace(/[^0-9a-z]/gi, '').slice(0, 4).toUpperCase()}`;
}

/** "14:02" in the phone's time zone. */
export function clockTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Penpot's card time: "14:02" today, "Mon" within the last week, otherwise "12 Dec". */
export function cardTime(iso: string, now: number): string {
  const d = new Date(iso);
  const today = new Date(now);
  if (d.toDateString() === today.toDateString()) return clockTime(iso);
  const days = (now - d.getTime()) / 86_400_000;
  if (days < 6) return WEEKDAYS[d.getDay()];
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "just now", "4 min ago", "2 h ago", "3 days ago" */
export function timeAgo(iso: string, now: number): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

const seconds = (fromIso: string, toIso: string) =>
  Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 1000));

/** Stopwatch style: "02:48", or "1:02:48" past an hour. */
export function stopwatch(fromIso: string, toIso: string): string {
  const s = seconds(fromIso, toIso);
  const h = Math.floor(s / 3600);
  const mmss = `${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return h ? `${h}:${mmss}` : mmss;
}

/** "48 s", "2 min 48 s", "1 h 3 min" */
export function preciseDuration(fromIso: string, toIso: string): string {
  const s = seconds(fromIso, toIso);
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
}

/** "850 m", "1.2 km" */
export function distanceLabel(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** "under a minute", "6 min", "1 h 5 min" */
export function duration(fromIso: string, toIso: string): string {
  const minutes = Math.floor((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000);
  if (minutes < 1) return 'under a minute';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
