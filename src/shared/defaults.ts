import type { AppData, Reminder, Settings, BuiltinSound, SoundSetting, Tag, Urgency } from './types';

export const BUILTIN_TAGS: Tag[] = [
  { id: 'jp', label: 'Japan', flag: 'JP', timezone: 'Asia/Tokyo', builtin: true },
  { id: 'kr', label: 'Korea', flag: 'KR', timezone: 'Asia/Seoul', builtin: true },
  { id: 'cn', label: 'China', flag: 'CN', timezone: 'Asia/Shanghai', builtin: true },
  { id: 'hk', label: 'Hong Kong', flag: 'HK', timezone: 'Asia/Hong_Kong', builtin: true },
  { id: 'tw', label: 'Taiwan', flag: 'TW', timezone: 'Asia/Taipei', builtin: true },
  { id: 'sg', label: 'Singapore', flag: 'SG', timezone: 'Asia/Singapore', builtin: true },
  { id: 'au', label: 'Australia', flag: 'AU', timezone: 'Australia/Sydney', builtin: true },
  { id: 'in', label: 'India', flag: 'IN', timezone: 'Asia/Kolkata', builtin: true },
  { id: 'nz', label: 'New Zealand', flag: 'NZ', timezone: 'Pacific/Auckland', builtin: true },
  { id: 'my', label: 'Malaysia', flag: 'MY', timezone: 'Asia/Kuala_Lumpur', builtin: true },
  { id: 'id', label: 'Indonesia', flag: 'ID', timezone: 'Asia/Jakarta', builtin: true },
  { id: 'th', label: 'Thailand', flag: 'TH', timezone: 'Asia/Bangkok', builtin: true },
  { id: 'asia', label: 'Asia / Multi', flag: 'ASIA', builtin: true },
];

export const DEFAULT_SETTINGS: Settings = {
  defaultSnooze: 5,
  autoStart: false,
  startHidden: false,
  catchUpMinutes: 60,
  highRepeatSeconds: 20,
  volume: 0.8,
  globalShortcut: 'CommandOrControl+Alt+R',
  trayHintShown: false,
};

export const SNOOZE_CHOICES = [5, 10, 15, 30];

/** Every synthesised sound id (kept in sync with BuiltinSound; used to validate stored/imported data). */
export const BUILTIN_SOUND_IDS: readonly BuiltinSound[] = [
  'chime', 'marimba', 'glass', 'harp', 'droplet',
  'bell', 'dingdong', 'pulse', 'sonar', 'phone', 'knock', 'gong',
  'alarm', 'siren', 'buzzer', 'klaxon', 'trill',
];

export const DEFAULT_SOUND_FOR: Record<Urgency, SoundSetting['builtin']> = {
  low: 'chime',
  medium: 'bell',
  high: 'alarm',
};

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function blankReminder(settings: Settings, tagId = 'asia'): Reminder {
  return {
    id: newId(),
    title: '',
    notes: '',
    times: ['09:00'],
    days: [1, 2, 3, 4, 5],
    repeat: 'weekly',
    timezone: 'local',
    tagId,
    urgency: 'medium',
    sound: { enabled: true, source: 'builtin', builtin: 'bell' },
    snoozeMinutes: settings.defaultSnooze,
    enabled: true,
    createdAt: Date.now(),
  };
}

const WEEKDAYS = [1, 2, 3, 4, 5];

function sample(
  id: string,
  title: string,
  tagId: string,
  timezone: string,
  times: string[],
  urgency: Urgency,
  extra: Partial<Reminder> = {},
): Reminder {
  return {
    id,
    title,
    notes: '',
    times,
    days: WEEKDAYS,
    timezone,
    tagId,
    urgency,
    sound: { enabled: true, source: 'builtin', builtin: DEFAULT_SOUND_FOR[urgency] },
    snoozeMinutes: 5,
    enabled: true,
    createdAt: 0,
    ...extra,
  };
}

/** Example desk routine. Times are pinned to each market's own clock, so they stay right across DST. */
export const SAMPLE_REMINDERS: Reminder[] = [
  sample('ex-asx-open', 'ASX open – check AUD/USD, BHP / RIO flows', 'au', 'Australia/Sydney', ['09:55'], 'medium'),
  sample('ex-nikkei', 'Check Nikkei futures levels vs overnight', 'jp', 'Asia/Tokyo', ['08:40'], 'medium', {
    notes: 'Compare OSE vs CME/SGX; flag gaps > 1% to clients.',
  }),
  sample('ex-kospi', 'KOSPI open – Samsung / SK Hynix foreign flows', 'kr', 'Asia/Seoul', ['08:55'], 'low'),
  sample('ex-taiex', 'TAIEX open – TSMC color for US clients', 'tw', 'Asia/Taipei', ['08:55'], 'low'),
  sample('ex-cny-fix', 'PBOC USD/CNY fixing – send to clients', 'cn', 'Asia/Shanghai', ['09:15'], 'high', {
    notes: 'Compare fix vs model estimate and previous close.',
  }),
  sample('ex-hk-open', 'HK open – HSI / HSCEI, southbound color', 'hk', 'Asia/Hong_Kong', ['09:25'], 'medium'),
  sample('ex-xyz-call', 'Call client XYZ – offer AUD/USD', 'au', 'local', ['10:30'], 'high', {
    days: [1, 3, 5],
    snoozeMinutes: 10,
  }),
  sample('ex-tokyo-pm', 'Tokyo afternoon session – re-check JP block interest', 'jp', 'Asia/Tokyo', ['12:25'], 'low'),
  sample('ex-southbound', 'Check southbound Stock Connect flows', 'hk', 'Asia/Hong_Kong', ['11:00', '15:00'], 'low'),
  sample('ex-sgx', 'SGX – STI movers & DBS/OCBC flows', 'sg', 'Asia/Singapore', ['10:00'], 'low', { enabled: false }),
  sample('ex-nifty', 'India pre-open – Nifty / GIFT Nifty gap', 'in', 'Asia/Kolkata', ['09:05'], 'medium'),
  sample('ex-asia-wrap', 'Asia close wrap – send EOD color to clients', 'asia', 'Asia/Hong_Kong', ['16:15'], 'high'),
];

export function defaultData(now = Date.now()): AppData {
  return {
    version: 1,
    reminders: SAMPLE_REMINDERS.map((r) => ({ ...r, createdAt: now })),
    tags: BUILTIN_TAGS,
    settings: { ...DEFAULT_SETTINGS },
    history: [],
    pending: [],
    mutedUntil: null,
    lastCheck: now,
  };
}

export const ZONE_LABELS: Record<string, string> = {
  'Asia/Tokyo': 'Tokyo',
  'Asia/Seoul': 'Seoul',
  'Asia/Shanghai': 'Shanghai',
  'Asia/Hong_Kong': 'Hong Kong',
  'Asia/Taipei': 'Taipei',
  'Asia/Singapore': 'Singapore',
  'Australia/Sydney': 'Sydney',
  'Asia/Kolkata': 'Mumbai',
  'Pacific/Auckland': 'Auckland',
  'Asia/Kuala_Lumpur': 'Kuala Lumpur',
  'Asia/Jakarta': 'Jakarta',
  'Asia/Bangkok': 'Bangkok',
};
