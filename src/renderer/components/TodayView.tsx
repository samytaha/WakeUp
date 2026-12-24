import { useMemo, useState } from 'react';
import { occurrenceKey, occurrencesBetween, startOfLocalDay } from '../../shared/schedule';
import type { AppState, HistoryEntry, Reminder } from '../../shared/types';
import { fmtRelative, fmtTime, fmtZoneTime, isLocalZone, zoneLabel } from '../lib/format';
import { Flag, TagLabel } from './Flag';
import { Empty, UrgencyPill } from './ui';

interface Occ {
  at: number;
  reminder: Reminder;
  outcome?: HistoryEntry['outcome'];
}

export function TodayView({ state, now, onEdit }: { state: AppState; now: number; onEdit: (r: Reminder) => void }) {
  const [showEarlier, setShowEarlier] = useState(false);
  const tagOf = (id: string) => state.tags.find((t) => t.id === id);

  const { upcoming, earlier } = useMemo(() => {
    const start = startOfLocalDay(now);
    const end = start + 86_400_000;
    const lastOutcome = new Map<string, HistoryEntry['outcome']>();
    for (const h of state.history) lastOutcome.set(h.key, h.outcome);
    const all: Occ[] = [];
    for (const r of state.reminders) {
      if (!r.enabled) continue;
      for (const at of occurrencesBetween(r, start - 1, end)) all.push({ at, reminder: r, outcome: lastOutcome.get(occurrenceKey(r.id, at)) });
    }
    all.sort((a, b) => a.at - b.at);
    return { upcoming: all.filter((o) => o.at > now), earlier: all.filter((o) => o.at <= now).reverse() };
  }, [state.reminders, state.history, now]);

  const waiting = state.pending.filter((p) => p.state !== 'showing' && !p.test);
  const next = upcoming[0];

  return (
    <div className="today">
      {next ? (
        <section className={`next-card u-${next.reminder.urgency}`} onClick={() => onEdit(next.reminder)}>
          <div className="next-label">Up next · {fmtRelative(next.at, now)}</div>
          <div className="next-main">
            <span className="next-time">{fmtTime(next.at)}</span>
            <div>
              <div className="next-title">{next.reminder.title}</div>
              <div className="meta">
                <TagLabel tag={tagOf(next.reminder.tagId)} /> <UrgencyPill urgency={next.reminder.urgency} />
                {!isLocalZone(next.reminder.timezone) && (
                  <span className="muted">
                    {fmtZoneTime(next.at, next.reminder.timezone)} {zoneLabel(next.reminder.timezone)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <Empty>Nothing else scheduled today. 🎉</Empty>
      )}

      {waiting.length > 0 && (
        <section>
          <h3 className="section-title">Snoozed &amp; held</h3>
          <ul className="occ-list">
            {waiting.map((p) => {
              const r = state.reminders.find((x) => x.id === p.reminderId);
              if (!r) return null;
              return (
                <li key={p.key} className={`occ u-${r.urgency}`}>
                  <span className="occ-time">{fmtTime(p.dueAt)}</span>
                  <Flag tag={tagOf(r.tagId)} />
                  <span className="occ-title">{r.title}</span>
                  <span className="muted">{p.state === 'snoozed' ? `snoozed ×${p.snoozeCount}` : 'held (muted)'} · {fmtRelative(p.dueAt, now)}</span>
                  <button className="btn ghost xs" onClick={() => window.api.dismissPending(p.key)}>
                    Dismiss
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h3 className="section-title">Remaining today ({upcoming.length})</h3>
        {upcoming.length === 0 ? (
          <Empty>All clear for the rest of the day.</Empty>
        ) : (
          <ul className="occ-list">
            {upcoming.map((o) => (
              <li key={`${o.reminder.id}${o.at}`} className={`occ u-${o.reminder.urgency}`} onClick={() => onEdit(o.reminder)}>
                <span className="occ-time">{fmtTime(o.at)}</span>
                <Flag tag={tagOf(o.reminder.tagId)} />
                <span className="occ-title">{o.reminder.title}</span>
                {!isLocalZone(o.reminder.timezone) && (
                  <span className="muted mono">
                    {fmtZoneTime(o.at, o.reminder.timezone)} {zoneLabel(o.reminder.timezone)}
                  </span>
                )}
                <span className="occ-rel">{fmtRelative(o.at, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {earlier.length > 0 && (
        <section>
          <button className="section-title link" onClick={() => setShowEarlier(!showEarlier)}>
            {showEarlier ? '▾' : '▸'} Earlier today ({earlier.length})
          </button>
          {showEarlier && (
            <ul className="occ-list past">
              {earlier.map((o) => (
                <li key={`${o.reminder.id}${o.at}`} className={`occ u-${o.reminder.urgency}`}>
                  <span className="occ-time">{fmtTime(o.at)}</span>
                  <Flag tag={tagOf(o.reminder.tagId)} />
                  <span className="occ-title">{o.reminder.title}</span>
                  <span className={`outcome o-${o.outcome ?? 'none'}`}>{o.outcome === 'done' ? '✓ Done' : o.outcome ?? '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
