// Wall-clock scheduler. Every tick compares "now" with the last checked instant and fires every
// occurrence in between, so sleep/hibernate, timer drift and clock changes never lose a reminder.
import { newId } from '../shared/defaults';
import { occurrenceKey, occurrencesBetween } from '../shared/schedule';
import type { AppData, HistoryEntry, Pending, PopupAction, Reminder } from '../shared/types';
import type { Store } from './store';

const TICK_MS = 5_000;
const MAX_LOOKBACK_MS = 3 * 86_400_000;

export class Scheduler {
  private timer: NodeJS.Timeout | null = null;

  constructor(private store: Store, private onShowingChanged: () => void) {}

  start() {
    this.tick();
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
  }

  tick(now = Date.now()) {
    const d = this.store.data;
    // Clock moved backwards (manual change / NTP jump): don't re-fire the past, just resync.
    if (now < d.lastCheck - 60_000) {
      d.lastCheck = now;
      this.store.touch();
      return;
    }
    const from = Math.max(d.lastCheck, now - MAX_LOOKBACK_MS);
    const seen = new Set<string>([...d.pending.map((p) => p.key), ...d.history.map((h) => h.key)]);
    const newPending: Pending[] = [];
    const missed: HistoryEntry[] = [];

    for (const r of d.reminders) {
      if (!r.enabled) continue;
      for (const t of occurrencesBetween(r, from, now)) {
        const key = occurrenceKey(r.id, t);
        if (seen.has(key)) continue;
        if (now - t > d.settings.catchUpMinutes * 60_000) {
          missed.push(historyEntry(r, key, t, now, 'missed'));
        } else {
          newPending.push({ key, reminderId: r.id, scheduledFor: t, dueAt: t, state: 'queued', snoozeCount: 0 });
        }
      }
    }

    const muteExpired = d.mutedUntil != null && d.mutedUntil <= now;
    const muted = d.mutedUntil != null && !muteExpired;
    const liveIds = new Set(d.reminders.map((r) => r.id));
    const orphaned = d.pending.some((p) => !p.test && !liveIds.has(p.reminderId));
    const promotable = !muted && [...d.pending, ...newPending].some((p) => p.state !== 'showing' && p.dueAt <= now);

    d.lastCheck = now;
    if (!newPending.length && !missed.length && !muteExpired && !orphaned && !promotable) {
      this.store.touch();
      return;
    }

    this.store.update((data) => {
      if (muteExpired) data.mutedUntil = null;
      data.history.push(...missed);
      data.pending = [...data.pending, ...newPending].filter((p) => p.test || liveIds.has(p.reminderId));
      if (!muted) {
        for (const p of data.pending) if (p.state !== 'showing' && p.dueAt <= now) p.state = 'showing';
      }
    });
    this.onShowingChanged();
  }

  act(key: string, action: PopupAction, now = Date.now()) {
    this.store.update((d) => {
      const p = d.pending.find((x) => x.key === key);
      if (!p) return;
      const r = d.reminders.find((x) => x.id === p.reminderId);
      if (action.type === 'done') {
        d.pending = d.pending.filter((x) => x.key !== key);
        if (r && !p.test) d.history.push(historyEntry(r, key, p.scheduledFor, now, 'done'));
      } else {
        const minutes = Math.max(1, Math.min(action.minutes, 24 * 60));
        p.state = 'snoozed';
        p.dueAt = now + minutes * 60_000;
        p.snoozeCount += 1;
        if (r && !p.test) d.history.push({ ...historyEntry(r, key, p.scheduledFor, now, 'snoozed'), snoozeMinutes: minutes });
      }
    });
    this.onShowingChanged();
  }

  snoozeAll(minutes: number) {
    for (const p of this.store.data.pending.filter((x) => x.state === 'showing')) this.act(p.key, { type: 'snooze', minutes });
  }

  dismiss(key: string) {
    this.store.update((d) => {
      d.pending = d.pending.filter((p) => p.key !== key);
    });
    this.onShowingChanged();
  }

  /** Fire a reminder immediately (preview from the editor/list). */
  test(r: Reminder) {
    const now = Date.now();
    this.store.update((d) => {
      d.pending.push({ key: `test|${r.id}|${now}`, reminderId: r.id, scheduledFor: now, dueAt: now, state: 'showing', snoozeCount: 0, test: true });
    });
    this.onShowingChanged();
  }

  setMute(minutes: number | null) {
    this.store.update((d) => {
      d.mutedUntil = minutes ? Date.now() + minutes * 60_000 : null;
    });
    this.tick();
  }
}

function historyEntry(r: Reminder, key: string, scheduledFor: number, at: number, outcome: HistoryEntry['outcome']): HistoryEntry {
  return { id: newId(), key, reminderId: r.id, title: r.title, tagId: r.tagId, urgency: r.urgency, scheduledFor, at, outcome };
}

export function nextUp(d: AppData, now = Date.now()): { reminder: Reminder; at: number } | null {
  let best: { reminder: Reminder; at: number } | null = null;
  for (const r of d.reminders) {
    if (!r.enabled) continue;
    const t = occurrencesBetween(r, now, now + 8 * 86_400_000)[0];
    if (t != null && (!best || t < best.at)) best = { reminder: r, at: t };
  }
  return best;
}
