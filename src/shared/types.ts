// Domain model shared by the main process, preload and renderer.

export type Urgency = 'low' | 'medium' | 'high';

/** Built-in flag artwork available for tags (rendered as inline SVG – emoji flags don't render on Windows). */
export type FlagCode = 'JP' | 'KR' | 'CN' | 'HK' | 'TW' | 'SG' | 'AU' | 'IN' | 'NZ' | 'MY' | 'ID' | 'TH' | 'ASIA';

export type BuiltinSound =
  // gentle
  | 'chime' | 'marimba' | 'glass' | 'harp' | 'droplet'
  // attention
  | 'bell' | 'dingdong' | 'pulse' | 'sonar' | 'phone' | 'knock' | 'gong'
  // urgent
  | 'alarm' | 'siren' | 'buzzer' | 'klaxon' | 'trill';

export interface SoundSetting {
  enabled: boolean;
  /** builtin = synthesised tone, system = OS sound file, custom = user .wav/.mp3 copied into app data */
  source: 'builtin' | 'system' | 'custom';
  builtin: BuiltinSound;
  /** Absolute path for system/custom sounds. */
  file?: string;
  fileName?: string;
}

export interface Reminder {
  id: string;
  title: string;
  notes?: string;
  /** "HH:MM" 24h, one or more per day. */
  times: string[];
  /** 0 = Sunday … 6 = Saturday, evaluated in `timezone`. Ignored for one-off reminders. */
  days: number[];
  /** 'weekly' (default; missing on data written before 1.2) repeats on `days`; 'once' fires on `date` only. */
  repeat?: 'weekly' | 'once';
  /** "YYYY-MM-DD" in `timezone`, used when repeat === 'once'. */
  date?: string;
  /** 'local' or an IANA zone (e.g. "Asia/Tokyo") – lets "Tokyo open 09:00 JST" stay correct wherever the desk sits. */
  timezone: string;
  tagId: string;
  urgency: Urgency;
  sound: SoundSetting;
  /** Default snooze for this reminder, minutes. */
  snoozeMinutes: number;
  enabled: boolean;
  createdAt: number;
}

export interface Tag {
  id: string;
  label: string;
  /** Built-in flag artwork, or null for custom tags (which use `code` + `color`, or `emoji`). */
  flag: FlagCode | null;
  code?: string;
  color?: string;
  emoji?: string;
  /** Market timezone, offered as a scheduling option in the editor. */
  timezone?: string;
  builtin: boolean;
}

export interface Settings {
  defaultSnooze: number;
  autoStart: boolean;
  startHidden: boolean;
  /** Missed reminders (sleep / app closed) newer than this still pop up; older ones are logged as missed. */
  catchUpMinutes: number;
  /** High-urgency popups replay their sound every N seconds until acknowledged (0 = off). */
  highRepeatSeconds: number;
  volume: number; // 0..1
  globalShortcut: string;
  trayHintShown: boolean;
}

/** A fired (or snoozed / queued) occurrence that still needs the user's attention. */
export interface Pending {
  key: string;
  reminderId: string;
  scheduledFor: number;
  /** When it should (re)appear. */
  dueAt: number;
  state: 'showing' | 'snoozed' | 'queued';
  snoozeCount: number;
  test?: boolean;
}

export type Outcome = 'done' | 'snoozed' | 'missed';

export interface HistoryEntry {
  id: string;
  key: string;
  reminderId: string;
  title: string;
  tagId: string;
  urgency: Urgency;
  scheduledFor: number;
  at: number;
  outcome: Outcome;
  snoozeMinutes?: number;
}

export interface AppData {
  /** On-disk schema version (see src/main/data.ts for migrations). */
  version: 1;
  /** App version that last wrote this file – a change triggers a pre-upgrade backup. */
  appVersion?: string;
  reminders: Reminder[];
  tags: Tag[];
  settings: Settings;
  history: HistoryEntry[];
  pending: Pending[];
  mutedUntil: number | null;
  lastCheck: number;
}

export interface UpdateStatus {
  state: 'idle' | 'checking' | 'none' | 'downloading' | 'ready' | 'error' | 'unsupported';
  version?: string;
  percent?: number;
  error?: string;
  checkedAt?: number;
}

/** What the renderer receives. */
export interface AppState extends AppData {
  dataPath: string;
  backupDir: string;
  loadNote: string | null;
  currentVersion: string;
  update: UpdateStatus;
  shortcutError: string | null;
  platform: string;
}

export interface PopupPayload {
  pending: Pending;
  reminder: Reminder;
  tag: Tag | undefined;
  settings: Settings;
}

export type PopupAction = { type: 'done' } | { type: 'snooze'; minutes: number };

export interface SoundFile {
  path: string;
  name: string;
}

/** Preload bridge exposed as `window.api`. */
export interface DeskApi {
  getState(): Promise<AppState>;
  onState(cb: (s: AppState) => void): () => void;
  onNewReminder(cb: () => void): () => void;
  saveReminder(r: Reminder): Promise<void>;
  deleteReminder(id: string): Promise<void>;
  setEnabled(id: string, enabled: boolean): Promise<void>;
  testReminder(id: string): Promise<void>;
  saveTag(t: Tag): Promise<void>;
  deleteTag(id: string): Promise<void>;
  updateSettings(s: Partial<Settings>): Promise<void>;
  muteFor(minutes: number | null): Promise<void>;
  snoozeAll(minutes: number): Promise<void>;
  dismissPending(key: string): Promise<void>;
  clearHistory(): Promise<void>;
  exportData(): Promise<string | null>;
  importData(mode: 'merge' | 'replace'): Promise<string | null>;
  chooseSoundFile(): Promise<SoundFile | null>;
  listSystemSounds(): Promise<SoundFile[]>;
  /** Returns a data: URL the renderer can play, or null if the main process played it natively. */
  loadSound(path: string, volume: number): Promise<string | null>;
  popupGet(key: string): Promise<PopupPayload | null>;
  popupAct(key: string, action: PopupAction): Promise<void>;
  checkForUpdates(): Promise<void>;
  installUpdate(): Promise<void>;
  openBackups(): Promise<void>;
}
