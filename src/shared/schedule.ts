// Pure scheduling maths: no Electron, no DOM. Used by the main-process scheduler
// and by the renderer (for "next trigger" / today's agenda), and unit-tested.
import type { Reminder } from './types';

const DAY_MS = 86_400_000;
const fmtCache = new Map<string, Intl.DateTimeFormat>();

export function localZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function resolveZone(tz: string | undefined): string {
  return !tz || tz === 'local' ? localZone() : tz;
}

function formatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

export interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function zonedParts(ms: number, tz: string): ZonedParts {
  const out: Record<string, number> = {};
  for (const p of formatter(tz).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
  };
}

/** Offset (ms) of `tz` from UTC at instant `ms`. */
function zoneOffset(ms: number, tz: string): number {
  const p = zonedParts(ms, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** Convert a wall-clock time in `tz` to an epoch instant (DST-safe). */
export function zonedToEpoch(year: number, month: number, day: number, hour: number, minute: number, tz: string): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const o1 = zoneOffset(guess, tz);
  const t = guess - o1;
  const o2 = zoneOffset(t, tz);
  return o1 === o2 ? t : guess - o2;
}

export function parseTime(hhmm: string): [number, number] | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h < 24 && mi < 60 ? [h, mi] : null;
}

export function occurrenceKey(reminderId: string, at: number): string {
  return `${reminderId}|${at}`;
}

/** All trigger instants of `r` in the half-open window (from, to]. Ignores `enabled`. */
export function occurrencesBetween(r: Pick<Reminder, 'times' | 'days' | 'timezone'>, from: number, to: number): number[] {
  if (to <= from || !r.times.length || !r.days.length) return [];
  const tz = resolveZone(r.timezone);
  const start = zonedParts(from, tz);
  const end = zonedParts(to, tz);
  const startDay = Date.UTC(start.year, start.month - 1, start.day);
  const endDay = Date.UTC(end.year, end.month - 1, end.day);
  const times = r.times.map(parseTime).filter((t): t is [number, number] => !!t);
  const result: number[] = [];
  for (let d = startDay; d <= endDay; d += DAY_MS) {
    const date = new Date(d);
    if (!r.days.includes(date.getUTCDay())) continue;
    for (const [h, mi] of times) {
      const t = zonedToEpoch(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), h, mi, tz);
      if (t > from && t <= to) result.push(t);
    }
  }
  return [...new Set(result)].sort((a, b) => a - b);
}

/** Next trigger strictly after `after`, or null if the reminder never fires. */
export function nextOccurrence(r: Reminder, after: number): number | null {
  if (!r.enabled) return null;
  return occurrencesBetween(r, after, after + 8 * DAY_MS)[0] ?? null;
}

export function startOfLocalDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
