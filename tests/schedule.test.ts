import { describe, expect, it } from 'vitest';
import { isFinished, nextOccurrence, occurrencesBetween, zonedToEpoch } from '../src/shared/schedule';
import { blankReminder, DEFAULT_SETTINGS } from '../src/shared/defaults';

const iso = (ms: number | null) => (ms == null ? null : new Date(ms).toISOString());

describe('zonedToEpoch', () => {
  it('converts Tokyo wall time (no DST)', () => {
    expect(iso(zonedToEpoch(2026, 12, 21, 8, 45, 'Asia/Tokyo'))).toBe('2026-12-20T23:45:00.000Z');
  });
  it('handles Sydney daylight saving both ways', () => {
    expect(iso(zonedToEpoch(2027, 1, 11, 10, 0, 'Australia/Sydney'))).toBe('2027-01-10T23:00:00.000Z'); // AEDT +11
    expect(iso(zonedToEpoch(2027, 7, 12, 10, 0, 'Australia/Sydney'))).toBe('2027-07-12T00:00:00.000Z'); // AEST +10
  });
  it('handles half-hour offsets (India)', () => {
    expect(iso(zonedToEpoch(2026, 12, 21, 9, 15, 'Asia/Kolkata'))).toBe('2026-12-21T03:45:00.000Z');
  });
});

describe('occurrencesBetween', () => {
  const r = { ...blankReminder(DEFAULT_SETTINGS), times: ['08:45', '12:30'], days: [1], timezone: 'Asia/Tokyo' };

  it('evaluates weekdays in the reminder zone, not UTC', () => {
    // Mon 08:45 JST is Sunday 23:45 UTC.
    const from = Date.parse('2026-12-20T00:00:00Z');
    const to = Date.parse('2026-12-22T00:00:00Z');
    expect(occurrencesBetween(r, from, to).map(iso)).toEqual(['2026-12-20T23:45:00.000Z', '2026-12-21T03:30:00.000Z']);
  });

  it('is half-open: excludes `from`, includes `to`', () => {
    const t = Date.parse('2026-12-20T23:45:00Z');
    expect(occurrencesBetween(r, t, t)).toEqual([]);
    expect(occurrencesBetween(r, t - 1, t)).toEqual([t]);
    expect(occurrencesBetween(r, t, t + 1)).toEqual([]);
  });

  it('nextOccurrence skips disabled reminders and finds next week', () => {
    const after = Date.parse('2026-12-21T04:00:00Z'); // after Monday's 12:30 JST
    expect(iso(nextOccurrence(r, after))).toBe('2026-12-27T23:45:00.000Z');
    expect(nextOccurrence({ ...r, enabled: false }, after)).toBeNull();
  });
});

describe('new markets', () => {
  it('handles Auckland daylight saving (NZDT +13 in January)', () => {
    expect(iso(zonedToEpoch(2027, 1, 11, 10, 0, 'Pacific/Auckland'))).toBe('2027-01-10T21:00:00.000Z');
    expect(iso(zonedToEpoch(2027, 7, 12, 10, 0, 'Pacific/Auckland'))).toBe('2027-07-11T22:00:00.000Z');
  });
  it('converts Jakarta / Bangkok (+7) and Kuala Lumpur (+8)', () => {
    expect(iso(zonedToEpoch(2026, 12, 23, 9, 0, 'Asia/Jakarta'))).toBe('2026-12-23T02:00:00.000Z');
    expect(iso(zonedToEpoch(2026, 12, 23, 9, 30, 'Asia/Bangkok'))).toBe('2026-12-23T02:30:00.000Z');
    expect(iso(zonedToEpoch(2026, 12, 23, 9, 0, 'Asia/Kuala_Lumpur'))).toBe('2026-12-23T01:00:00.000Z');
  });
});

describe('one-off reminders', () => {
  const once = { times: ['09:00', '14:30'], days: [], timezone: 'Asia/Tokyo', repeat: 'once' as const, date: '2027-01-05' };

  it('fires only on its date, in its zone, ignoring days', () => {
    const from = Date.parse('2027-01-01T00:00:00Z');
    const to = Date.parse('2027-01-31T00:00:00Z');
    expect(occurrencesBetween(once, from, to).map(iso)).toEqual(['2027-01-05T00:00:00.000Z', '2027-01-05T05:30:00.000Z']);
  });

  it('nextOccurrence finds a date far ahead, then nothing once past', () => {
    const r = { ...blankReminder(DEFAULT_SETTINGS), ...once };
    expect(iso(nextOccurrence(r, Date.parse('2026-06-01T00:00:00Z')))).toBe('2027-01-05T00:00:00.000Z');
    expect(nextOccurrence(r, Date.parse('2027-01-05T06:00:00Z'))).toBeNull();
    expect(isFinished(r, Date.parse('2027-01-05T06:00:00Z'))).toBe(true);
    expect(isFinished(r, Date.parse('2027-01-05T01:00:00Z'))).toBe(false);
  });

  it('rejects invalid dates', () => {
    expect(occurrencesBetween({ ...once, date: '2027-02-30' }, 0, Number.MAX_SAFE_INTEGER)).toEqual([]);
  });
});
