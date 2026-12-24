import { describe, expect, it } from 'vitest';
import { blankReminder, DEFAULT_SETTINGS } from '../src/shared/defaults';
import type { AppData } from '../src/shared/types';
import { Scheduler } from '../src/main/scheduler';

const T0 = Date.parse('2026-12-21T08:00:00Z'); // Monday

function setup(lastCheck = T0) {
  const data: AppData = {
    version: 1,
    reminders: [{ ...blankReminder(DEFAULT_SETTINGS), id: 'r1', title: 'Nikkei', times: ['08:05', '09:00'], days: [0, 1, 2, 3, 4, 5, 6], timezone: 'UTC' }],
    tags: [],
    settings: { ...DEFAULT_SETTINGS, catchUpMinutes: 30 },
    history: [],
    pending: [],
    mutedUntil: null,
    lastCheck,
  };
  const store = { data, update: (fn: (d: AppData) => void) => fn(data), touch: () => {} };
  let syncs = 0;
  const s = new Scheduler(store as never, () => syncs++);
  return { data, s, syncs: () => syncs };
}

const min = 60_000;

describe('Scheduler', () => {
  it('fires an occurrence once, on the first tick after it is due', () => {
    const { data, s } = setup();
    s.tick(T0 + 4 * min);
    expect(data.pending).toHaveLength(0);
    s.tick(T0 + 5 * min + 3000);
    expect(data.pending.map((p) => p.state)).toEqual(['showing']);
    s.tick(T0 + 6 * min);
    expect(data.pending).toHaveLength(1);
  });

  it('after sleep: recent misses pop up, old ones are logged as missed', () => {
    const { data, s } = setup();
    s.tick(T0 + 70 * min); // woke at 09:10: 08:05 is 65 min late (> 30), 09:00 is 10 min late
    expect(data.history.map((h) => h.outcome)).toEqual(['missed']);
    expect(data.pending.map((p) => new Date(p.scheduledFor).toISOString())).toEqual(['2026-12-21T09:00:00.000Z']);
  });

  it('mute holds reminders and releases them when it expires', () => {
    const { data, s } = setup();
    data.mutedUntil = T0 + 10 * min;
    s.tick(T0 + 6 * min);
    expect(data.pending[0].state).toBe('queued');
    s.tick(T0 + 11 * min);
    expect(data.mutedUntil).toBeNull();
    expect(data.pending[0].state).toBe('showing');
  });

  it('snooze re-shows after the chosen minutes; done logs history', () => {
    const { data, s } = setup();
    s.tick(T0 + 6 * min);
    const key = data.pending[0].key;
    s.act(key, { type: 'snooze', minutes: 10 }, T0 + 6 * min);
    expect(data.pending[0]).toMatchObject({ state: 'snoozed', snoozeCount: 1 });
    s.tick(T0 + 15 * min);
    expect(data.pending[0].state).toBe('snoozed');
    s.tick(T0 + 16 * min + 1);
    expect(data.pending[0].state).toBe('showing');
    s.act(key, { type: 'done' }, T0 + 17 * min);
    expect(data.pending).toHaveLength(0);
    expect(data.history.map((h) => h.outcome)).toEqual(['snoozed', 'done']);
  });

  it('never re-fires when the clock jumps backwards', () => {
    const { data, s } = setup();
    s.tick(T0 + 6 * min);
    s.act(data.pending[0].key, { type: 'done' }, T0 + 6 * min);
    s.tick(T0 - 10 * min); // clock set back
    s.tick(T0 + 6 * min);
    expect(data.pending).toHaveLength(0);
  });
});
