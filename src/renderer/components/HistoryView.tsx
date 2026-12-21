import { useMemo } from 'react';
import type { AppState, HistoryEntry } from '../../shared/types';
import { dayLabel, fmtTime } from '../lib/format';
import { Flag } from './Flag';
import { Empty } from './ui';

const OUTCOME_LABEL: Record<HistoryEntry['outcome'], string> = { done: '✓ Done', snoozed: 'Snoozed', missed: 'Missed' };

export function HistoryView({ state, now }: { state: AppState; now: number }) {
  const groups = useMemo(() => {
    const byDay = new Map<string, HistoryEntry[]>();
    for (const h of [...state.history].sort((a, b) => b.at - a.at)) {
      const label = dayLabel(h.at, now);
      byDay.set(label, [...(byDay.get(label) ?? []), h]);
    }
    return [...byDay.entries()];
  }, [state.history, now]);

  const counts = state.history.reduce<Record<string, number>>((acc, h) => ((acc[h.outcome] = (acc[h.outcome] ?? 0) + 1), acc), {});

  return (
    <div className="history">
      <div className="toolbar">
        <div className="stats">
          <span className="outcome o-done">{counts.done ?? 0} done</span>
          <span className="outcome o-snoozed">{counts.snoozed ?? 0} snoozes</span>
          <span className="outcome o-missed">{counts.missed ?? 0} missed</span>
          <span className="muted">last 7 days</span>
        </div>
        {state.history.length > 0 && (
          <button className="btn ghost sm" onClick={() => window.api.clearHistory()}>
            Clear history
          </button>
        )}
      </div>
      {groups.length === 0 && <Empty>No activity in the last 7 days yet.</Empty>}
      {groups.map(([day, entries]) => (
        <section key={day}>
          <h3 className="section-title">{day}</h3>
          <ul className="occ-list">
            {entries.map((h) => (
              <li key={h.id} className={`occ u-${h.urgency}`}>
                <span className="occ-time">{fmtTime(h.at)}</span>
                <Flag tag={state.tags.find((t) => t.id === h.tagId)} />
                <span className="occ-title">{h.title}</span>
                <span className="muted">due {fmtTime(h.scheduledFor)}</span>
                <span className={`outcome o-${h.outcome}`}>
                  {OUTCOME_LABEL[h.outcome]}
                  {h.snoozeMinutes ? ` ${h.snoozeMinutes}m` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
