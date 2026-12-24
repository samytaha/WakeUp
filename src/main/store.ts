// JSON persistence in the OS user-data folder: atomic writes, corruption backup, and upgrade safety
// (a backup is taken whenever a different app version opens the file).
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { defaultData } from '../shared/defaults';
import type { AppData } from '../shared/types';
import { DATA_VERSION, normalize } from './data';

export { sanitizeReminder, sanitizeTag } from './data';

const HISTORY_DAYS = 7;
const KEEP_BACKUPS = 10;
/** Where pre-rename builds ("Asia Desk Reminder") kept their data, relative to the app-data folder. */
const LEGACY_FILES = [path.join('Asia Desk Reminder', 'asia-desk-data.json')];

type Listener = (d: AppData) => void;

export class Store {
  readonly file: string;
  readonly backupDir: string;
  data: AppData;
  /** Human-readable note about what happened at load (shown in Settings). */
  loadNote: string | null = null;
  private saveTimer: NodeJS.Timeout | null = null;
  private listeners = new Set<Listener>();

  constructor() {
    const dir = app.getPath('userData');
    this.file = path.join(dir, 'wakeup-data.json');
    this.backupDir = path.join(dir, 'backups');
    this.data = this.load();
  }

  private load(): AppData {
    const version = app.getVersion();
    if (!fs.existsSync(this.file) && !this.adoptLegacyFile()) {
      const d = { ...defaultData(), appVersion: version };
      this.writeNow(d);
      return d;
    }
    let raw: any;
    try {
      raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch (err) {
      const backup = this.backup('corrupt');
      console.error('Data file unreadable, backed up to', backup, err);
      this.loadNote = `Your data file could not be read and was saved to ${backup}. Starting with the sample reminders.`;
      return { ...defaultData(), appVersion: version };
    }
    if (raw?.appVersion !== version) {
      // First launch of a new (or older) version: keep a copy of exactly what was on disk.
      const from = typeof raw?.appVersion === 'string' ? raw.appVersion : 'pre-1.1';
      const backup = this.backup(`v${from}`);
      this.loadNote ??= `Updated from ${from} to ${version}. A backup of your reminders was saved first: ${backup}`;
    }
    if (Number.isInteger(raw?.version) && raw.version > DATA_VERSION) {
      this.loadNote = `This data was saved by a newer WakeUp. A backup was kept; please install the latest version.`;
    }
    const data = normalize(raw, version);
    this.writeNow(data);
    return data;
  }

  /** Copy data from a pre-rename install the first time WakeUp runs. Returns true if adopted. */
  private adoptLegacyFile(): boolean {
    const appData = path.dirname(app.getPath('userData'));
    for (const rel of LEGACY_FILES) {
      const legacy = path.join(appData, rel);
      if (!fs.existsSync(legacy)) continue;
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.copyFileSync(legacy, this.file);
      this.loadNote = `Imported your reminders from ${legacy}.`;
      return true;
    }
    return false;
  }

  /** Copy the current data file into backups/ and prune old copies. Returns the backup path. */
  backup(label: string): string {
    fs.mkdirSync(this.backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const dest = path.join(this.backupDir, `wakeup-data-${label.replace(/[^\w.-]/g, '_')}-${stamp}.json`);
    try {
      fs.copyFileSync(this.file, dest);
    } catch {
      /* nothing to back up */
    }
    const old = fs
      .readdirSync(this.backupDir)
      .filter((f) => f.startsWith('wakeup-data-'))
      .map((f) => ({ f, t: fs.statSync(path.join(this.backupDir, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t) // newest first
      .slice(KEEP_BACKUPS);
    for (const { f } of old) fs.rmSync(path.join(this.backupDir, f), { force: true });
    return dest;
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
