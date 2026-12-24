// Pure data handling (no Electron): validation, normalisation and schema migrations.
// Everything here runs on every launch, so an upgraded app always reads data written by an older one.
import { BUILTIN_SOUND_IDS, BUILTIN_TAGS, DEFAULT_SETTINGS, defaultData } from '../shared/defaults';
import { parseDate } from '../shared/schedule';
import type { AppData, Reminder, Tag } from '../shared/types';

/**
 * Current on-disk schema version. To change the stored shape in a future release:
 *   1. bump DATA_VERSION,
 *   2. add MIGRATIONS[oldVersion] that turns a version-N object into version N+1,
 *   3. add a test in tests/data.test.ts using a real old file.
 * Additive changes (new settings, new built-in tags, new optional fields) need no migration:
 * normalize() fills them from defaults.
 */
export const DATA_VERSION = 1;

const MIGRATIONS: Record<number, (raw: any) => any> = {
  // 1: (raw) => ({ ...raw, version: 2, /* reshape here */ }),
};

export function sanitizeReminder(r: any): Reminder | null {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.title !== 'string') return null;
  const times = Array.isArray(r.times) ? r.times.filter((t: unknown) => typeof t === 'string' && /^\d{1,2}:\d{2}$/.test(t)) : [];
  const days = Array.isArray(r.days) ? r.days.filter((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) : [];
  return {
    id: r.id,
    title: r.title.slice(0, 300),
    notes: typeof r.notes === 'string' ? r.notes.slice(0, 2000) : '',
    times,
    days,
    repeat: r.repeat === 'once' && parseDate(r.date) ? 'once' : 'weekly',
    ...(r.repeat === 'once' && parseDate(r.date) ? { date: r.date } : {}),
    timezone: typeof r.timezone === 'string' ? r.timezone : 'local',
    tagId: typeof r.tagId === 'string' ? r.tagId : 'asia',
    urgency: ['low', 'medium', 'high'].includes(r.urgency) ? r.urgency : 'medium',
    sound: {
      enabled: r.sound?.enabled !== false,
      source: ['builtin', 'system', 'custom'].includes(r.sound?.source) ? r.sound.source : 'builtin',
      builtin: BUILTIN_SOUND_IDS.includes(r.sound?.builtin) ? r.sound.builtin : 'bell',
      file: typeof r.sound?.file === 'string' ? r.sound.file : undefined,
      fileName: typeof r.sound?.fileName === 'string' ? r.sound.fileName : undefined,
    },
    snoozeMinutes: Number.isFinite(r.snoozeMinutes) && r.snoozeMinutes > 0 ? Math.min(r.snoozeMinutes, 24 * 60) : 5,
    enabled: r.enabled !== false,
    createdAt: Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
  };
}

export function sanitizeTag(t: any): Tag | null {
  if (!t || typeof t.id !== 'string' || typeof t.label !== 'string') return null;
  return {
    id: t.id,
    label: t.label.slice(0, 40),
    flag: null,
    code: typeof t.code === 'string' ? t.code.slice(0, 4) : undefined,
    color: typeof t.color === 'string' ? t.color : '#64748b',
    emoji: typeof t.emoji === 'string' ? t.emoji.slice(0, 8) : undefined,
    timezone: typeof t.timezone === 'string' ? t.timezone : undefined,
    builtin: false,
  };
}

/** Run schema migrations from the file's version up to DATA_VERSION. */
export function migrate(raw: any): any {
  let d = raw;
  let v = Number.isInteger(d?.version) ? d.version : 1;
  while (v < DATA_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error(`No migration from data version ${v}`);
    d = step(d);
    v += 1;
  }
  return d;
}

/**
 * Bring any stored object to the current shape. User content (reminders, custom tags, history,
 * snoozes, settings) is always kept; built-in tags and missing settings come from this release.
 */
export function normalize(raw: any, appVersion?: string): AppData {
  const base = defaultData();
  if (!raw || typeof raw !== 'object') return { ...base, appVersion };
  const d = migrate(raw);
  const builtinIds = new Set(BUILTIN_TAGS.map((t) => t.id));
  const customTags = (Array.isArray(d.tags) ? d.tags : [])
    .filter((t: any) => !t?.builtin && !builtinIds.has(t?.id))
    .map(sanitizeTag)
    .filter(Boolean) as Tag[];
  const tagIds = new Set([...builtinIds, ...customTags.map((t) => t.id)]);
  const reminders = Array.isArray(d.reminders) ? (d.reminders.map(sanitizeReminder).filter(Boolean) as Reminder[]) : base.reminders;
  return {
    version: 1,
    appVersion: appVersion ?? d.appVersion,
    reminders: reminders.map((r) => (tagIds.has(r.tagId) ? r : { ...r, tagId: 'asia' })),
    tags: [...BUILTIN_TAGS, ...customTags],
    settings: { ...DEFAULT_SETTINGS, ...(d.settings && typeof d.settings === 'object' ? d.settings : {}) },
    history: Array.isArray(d.history) ? d.history : [],
    pending: Array.isArray(d.pending) ? d.pending : [],
    mutedUntil: typeof d.mutedUntil === 'number' ? d.mutedUntil : null,
    lastCheck: typeof d.lastCheck === 'number' ? d.lastCheck : Date.now(),
  };
}
