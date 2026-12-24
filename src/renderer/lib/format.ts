import { ZONE_LABELS } from '../../shared/defaults';
import { localZone, resolveZone, zonedParts } from '../../shared/schedule';

const pad = (n: number) => String(n).padStart(2, '0');

export function fmtTime(ms: number, withSeconds = false): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}${withSeconds ? `:${pad(d.getSeconds())}` : ''}`;
}

export function fmtZoneTime(ms: number, tz: string): string {
  const p = zonedParts(ms, resolveZone(tz));
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function fmtRelative(ms: number, now: number): string {
  const diff = ms - now;
  const mins = Math.round(Math.abs(diff) / 60_000);
  const text = mins < 1 ? 'now' : mins < 60 ? `${mins}m` : mins < 1440 ? `${Math.floor(mins / 60)}h ${pad(mins % 60)}m` : `${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h`;
  if (text === 'now') return 'now';
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const dayShort = (d: number) => WD[d];

export function dayLabel(ms: number, now: number): string {
  const a = new Date(ms);
  const b = new Date(now);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(a) - day(b)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return a.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

export function daysSummary(days: number[]): string {
  const s = new Set(days);
  if (s.size === 7) return 'Every day';
  if (s.size === 0) return 'Never';
  if (s.size === 5 && [1, 2, 3, 4, 5].every((d) => s.has(d))) return 'Mon–Fri';
  if (s.size === 2 && s.has(0) && s.has(6)) return 'Weekends';
  return WEEK_ORDER.filter((d) => s.has(d)).map(dayShort).join(', ');
}

/** "YYYY-MM-DD" → "Thu 24 Dec" (year added when it isn't the current one). */
export function fmtDate(ymd: string | undefined, now = Date.now()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd ?? '');
  if (!m) return 'No date';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

export function zoneLabel(tz: string): string {
  if (!tz || tz === 'local') return 'Local';
  return ZONE_LABELS[tz] ?? tz.split('/').pop()!.replace(/_/g, ' ');
}

/** True when the reminder's zone is effectively the user's own. */
export function isLocalZone(tz: string): boolean {
  return !tz || tz === 'local' || tz === localZone();
}
