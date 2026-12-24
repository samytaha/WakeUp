import { useMemo, useState } from 'react';
import { isFinished, isOnce, nextOccurrence } from '../../shared/schedule';
import type { AppState, Reminder } from '../../shared/types';
import { dayLabel, daysSummary, fmtDate, fmtRelative, fmtTime, isLocalZone, zoneLabel } from '../lib/format';
import { Flag } from './Flag';
import { Empty, Toggle, UrgencyPill } from './ui';

interface Props {
  state: AppState;
  now: number;
  onEdit: (r: Reminder) => void;
  onDuplicate: (r: Reminder) => void;
  onNew: () => void;
}

export function ReminderList({ state, now, onEdit, onDuplicate, onNew }: Props) {
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const tagOf = (id: string) => state.tags.find((t) => t.id === id);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.reminders
      .filter((r) => (!tagFilter || r.tagId === tagFilter) && (!q || `${r.title} ${r.notes} ${tagOf(r.tagId)?.label}`.toLowerCase().includes(q)))
      .map((r) => ({ r, next: nextOccurrence(r, now) }))
      .sort((a, b) => (a.next ?? Infinity) - (b.next ?? Infinity) || a.r.title.localeCompare(b.r.title));
  }, [state.reminders, state.tags, query, tagFilter, now]);

  const usedTags = state.tags.filter((t) => state.reminders.some((r) => r.tagId === t.id));

  return (
    <div className="list-view">
      <div className="toolbar">
        <input className="search" placeholder="Search reminders…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="tag-filter">
          <button className={`chip ${!tagFilter ? 'active' : ''}`} onClick={() => setTagFilter(null)}>
            All
          </button>
          {usedTags.map((t) => (
            <button key={t.id} className={`chip ${tagFilter === t.id ? 'active' : ''}`} onClick={() => setTagFilter(tagFilter === t.id ? null : t.id)} title={t.label}>
              <Flag tag={t} size={16} />
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <Empty>
          No reminders match. <button className="btn link" onClick={onNew}>Create one</button>
        </Empty>
      ) : (
        <ul className="reminders">
          {rows.map(({ r, next }) => (
            <li key={r.id} className={`reminder u-${r.urgency} ${r.enabled && !isFinished(r, now) ? '' : 'disabled'}`} onClick={() => onEdit(r)}>
              <Toggle checked={r.enabled} onChange={(v) => window.api.setEnabled(r.id, v)} label={r.enabled ? 'Disable' : 'Enable'} />
              <Flag tag={tagOf(r.tagId)} size={24} />
              <div className="reminder-body">
                <div className="reminder-title">{r.title}</div>
                <div className="meta">
                  <span>{tagOf(r.tagId)?.label}</span>
                  <span className="dot">·</span>
                  {r.times.map((t) => (
                    <span key={t} className="time-chip">
                      {t}
                    </span>
                  ))}
                  <span>{isOnce(r) ? `Once · ${fmtDate(r.date, now)}` : daysSummary(r.days)}</span>
                  {!isLocalZone(r.timezone) && <span className="muted">({zoneLabel(r.timezone)} time)</span>}
                  {r.sound.enabled ? <span title="Sound on">🔊</span> : <span title="Silent">🔇</span>}
                </div>
              </div>
              <UrgencyPill urgency={r.urgency} />
              <div className="next">
                {next ? (
                  <>
                    <div className="mono">
                      {dayLabel(next, now)} {fmtTime(next)}
                    </div>
                    <div className="muted">{fmtRelative(next, now)}</div>
                  </>
                ) : (
                  <div className="muted">{isFinished(r, now) ? 'Fired' : r.enabled ? 'No days set' : 'Off'}</div>
                )}
              </div>
              <div className="row-actions" onClick={(e) => e.stopPropagation()}>
                <button className="icon-btn" title="Test popup now" onClick={() => window.api.testReminder(r.id)}>
                  ▶
                </button>
                <button className="icon-btn" title="Duplicate" onClick={() => onDuplicate(r)}>
                  ⧉
                </button>
                {confirmDelete === r.id ? (
                  <button className="btn danger xs" onClick={() => window.api.deleteReminder(r.id)} onBlur={() => setConfirmDelete(null)} autoFocus>
                    Delete?
                  </button>
                ) : (
                  <button className="icon-btn" title="Delete" onClick={() => setConfirmDelete(r.id)}>
                    🗑
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
