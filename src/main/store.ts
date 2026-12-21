// JSON persistence in the OS user-data folder, with atomic writes and corruption backup.
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_TAGS, DEFAULT_SETTINGS, defaultData } from '../shared/defaults';
import type { AppData, Reminder, Tag } from '../shared/types';

const HISTORY_DAYS = 7;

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
    timezone: typeof r.timezone === 'string' ? r.timezone : 'local',
    tagId: typeof r.tagId === 'string' ? r.tagId : 'asia',
    urgency: ['low', 'medium', 'high'].includes(r.urgency) ? r.urgency : 'medium',
    sound: {
      enabled: r.sound?.enabled !== false,
      source: ['builtin', 'system', 'custom'].includes(r.sound?.source) ? r.sound.source : 'builtin',
      builtin: ['chime', 'bell', 'pulse', 'alarm'].includes(r.sound?.builtin) ? r.sound.builtin : 'bell',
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

function normalize(raw: any): AppData {
  const base = defaultData();
  if (!raw || typeof raw !== 'object') return base;
  const customTags = (Array.isArray(raw.tags) ? raw.tags : []).filter((t: any) => !t?.builtin).map(sanitizeTag).filter(Boolean) as Tag[];
  return {
    version: 1,
    reminders: Array.isArray(raw.reminders) ? (raw.reminders.map(sanitizeReminder).filter(Boolean) as Reminder[]) : base.reminders,
    tags: [...BUILTIN_TAGS, ...customTags],
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
    history: Array.isArray(raw.history) ? raw.history : [],
    pending: Array.isArray(raw.pending) ? raw.pending : [],
    mutedUntil: typeof raw.mutedUntil === 'number' ? raw.mutedUntil : null,
    lastCheck: typeof raw.lastCheck === 'number' ? raw.lastCheck : Date.now(),
  };
}

type Listener = (d: AppData) => void;

export class Store {
  readonly file: string;
  data: AppData;
  private saveTimer: NodeJS.Timeout | null = null;
  private listeners = new Set<Listener>();

  constructor() {
    this.file = path.join(app.getPath('userData'), 'asia-desk-data.json');
    this.data = this.load();
  }

  private load(): AppData {
    if (!fs.existsSync(this.file)) {
      const d = defaultData();
      this.writeNow(d);
      return d;
    }
    try {
      return normalize(JSON.parse(fs.readFileSync(this.file, 'utf8')));
    } catch (err) {
      const backup = this.file.replace(/\.json$/, `.corrupt-${Date.now()}.json`);
      try { fs.copyFileSync(this.file, backup); } catch { /* ignore */ }
      console.error('Data file unreadable, backed up to', backup, err);
      return defaultData();
    }
  }

  onChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Mutate, persist soon, and notify listeners (UI, tray). */
  update(fn: (d: AppData) => void): void {
    fn(this.data);
    this.pruneHistory();
    this.scheduleSave(300);
    for (const l of this.listeners) l(this.data);
  }

  /** Persist a bookkeeping-only change (e.g. lastCheck) lazily without notifying the UI. */
  touch(): void {
    this.scheduleSave(30_000);
  }

  private pruneHistory() {
    const cutoff = Date.now() - HISTORY_DAYS * 86_400_000;
    if (this.data.history.some((h) => h.at < cutoff)) {
      this.data.history = this.data.history.filter((h) => h.at >= cutoff);
    }
    if (this.data.history.length > 5000) this.data.history = this.data.history.slice(-5000);
  }

  private scheduleSave(delay: number) {
    if (this.saveTimer && delay > 1000) return; // a sooner save is already queued
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), delay);
  }

  flush(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.writeNow(this.data);
  }

  private writeNow(d: AppData) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
    fs.renameSync(tmp, this.file);
  }
}
