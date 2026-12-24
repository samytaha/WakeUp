import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DATA_VERSION, migrate, normalize, sanitizeReminder } from '../src/main/data';
import { BUILTIN_TAGS, DEFAULT_SETTINGS } from '../src/shared/defaults';

const v100 = () => JSON.parse(fs.readFileSync(new URL('./fixtures/data-v1.0.0.json', import.meta.url), 'utf8'));

describe('upgrading data written by v1.0.0', () => {
  const d = normalize(v100(), '1.1.0');

  it('keeps every reminder exactly, including custom sounds and disabled ones', () => {
    const old = v100().reminders;
    expect(d.reminders).toHaveLength(2);
    expect(d.reminders[0]).toEqual({ ...old[0], repeat: 'weekly' }); // pre-1.2 reminders become weekly
    expect(d.reminders[1]).toMatchObject({ id: 'u-1', times: ['10:30', '14:00'], enabled: false, tagId: 'c-phil', snoozeMinutes: 15 });
  });

  it('keeps custom tags, history, snoozes and the user’s settings', () => {
    expect(d.tags.find((t) => t.id === 'c-phil')).toMatchObject({ label: 'Philippines', code: 'PH', timezone: 'Asia/Manila' });
    expect(d.history).toHaveLength(1);
    expect(d.pending[0]).toMatchObject({ key: 'u-1|1797839400000', state: 'snoozed' });
    expect(d.settings).toMatchObject({ defaultSnooze: 10, autoStart: true, catchUpMinutes: 120, volume: 0.4, globalShortcut: 'CommandOrControl+Shift+K' });
  });

  it('adds what the new release brings: new market tags and new settings', () => {
    expect(d.tags.filter((t) => t.builtin).map((t) => t.id)).toEqual(BUILTIN_TAGS.map((t) => t.id));
    expect(d.tags.map((t) => t.id)).toEqual(expect.arrayContaining(['nz', 'my', 'id', 'th']));
    expect(d.settings.highRepeatSeconds).toBe(DEFAULT_SETTINGS.highRepeatSeconds);
    expect(d.appVersion).toBe('1.1.0');
  });

  it('re-homes reminders whose tag no longer exists instead of dropping them', () => {
    const raw = v100();
    raw.tags = raw.tags.filter((t: any) => t.id !== 'c-phil');
    expect(normalize(raw).reminders.find((r) => r.id === 'u-1')?.tagId).toBe('asia');
  });

  it('is idempotent: loading upgraded data again changes nothing', () => {
    expect(normalize(JSON.parse(JSON.stringify(d)), '1.1.0')).toEqual(d);
  });

  it('migrate() passes current-version data through untouched', () => {
    const raw = v100();
    expect(raw.version).toBe(DATA_VERSION);
    expect(migrate(raw)).toBe(raw);
  });
});

describe('one-off reminders in stored data', () => {
  it('keeps repeat/date, and treats old or malformed entries as weekly', () => {
    const base = { id: 'a', title: 'A', times: ['09:00'], days: [1] };
    expect(sanitizeReminder({ ...base, repeat: 'once', date: '2027-01-05' })).toMatchObject({ repeat: 'once', date: '2027-01-05' });
    expect(sanitizeReminder(base)?.repeat).toBe('weekly');
    expect(sanitizeReminder({ ...base, repeat: 'once', date: 'soon' })).toMatchObject({ repeat: 'weekly' });
  });
});
