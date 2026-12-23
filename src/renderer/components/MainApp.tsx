import { useEffect, useMemo, useRef, useState } from 'react';
import { blankReminder } from '../../shared/defaults';
import { occurrencesBetween, startOfLocalDay } from '../../shared/schedule';
import type { Reminder } from '../../shared/types';
import { fmtTime } from '../lib/format';
import { useAppState, useNow } from '../lib/hooks';
import { HistoryView } from './HistoryView';
import { MarketClocks } from './MarketClocks';
import { ReminderEditor } from './ReminderEditor';
import { ReminderList } from './ReminderList';
import { SettingsView } from './SettingsView';
import { TodayView } from './TodayView';

type View = 'today' | 'all' | 'history' | 'settings';

export function MainApp() {
  const state = useAppState();
  const now = useNow(15_000);
  const [view, setView] = useState<View>('today');
  const [editing, setEditing] = useState<{ reminder: Reminder; isNew: boolean } | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const openNew = () => {
    const s = stateRef.current;
    if (s) setEditing({ reminder: blankReminder(s.settings), isNew: true });
  };

  useEffect(() => window.api.onNewReminder(openNew), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openNew();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (state) document.body.dataset.platform = state.platform;
  }, [state?.platform]);

  const remainingToday = useMemo(() => {
    if (!state) return 0;
    const end = startOfLocalDay(now) + 86_400_000;
    return state.reminders.filter((r) => r.enabled).reduce((n, r) => n + occurrencesBetween(r, now, end).length, 0);
  }, [state, now]);

  if (!state) return <div className="loading">Loading…</div>;

  const muted = state.mutedUntil != null && state.mutedUntil > now;
  const showing = state.pending.filter((p) => p.state === 'showing').length;
  const edit = (r: Reminder) => setEditing({ reminder: structuredClone(r), isNew: false });
  const duplicate = (r: Reminder) =>
    setEditing({ reminder: { ...structuredClone(r), id: blankReminder(state.settings).id, title: `${r.title} (copy)`, createdAt: Date.now() }, isNew: true });

  const tabs: [View, string, number | null][] = [
    ['today', 'Today', remainingToday],
    ['all', 'All reminders', state.reminders.length],
    ['history', 'History', null],
    ['settings', 'Settings', null],
  ];

  return (
    <div className="app">
      <header className="titlebar">
        <div className="brand">
          <img src="./icon.svg" alt="" width={20} height={20} />
          <span>WakeUp</span>
        </div>
        <span className="spacer" />
        <div className="titlebar-actions">
          {showing > 0 && (
            <button className="btn ghost sm" onClick={() => window.api.snoozeAll(state.settings.defaultSnooze)} title="Snooze every open popup">
              Snooze all ({showing})
            </button>
          )}
          {muted ? (
            <button className="btn warn sm" onClick={() => window.api.muteFor(null)} title="Reminders are held until the mute ends">
              🔕 Muted until {fmtTime(state.mutedUntil!)} · Unmute
            </button>
          ) : (
            <select
              className="btn ghost sm mute-select"
              value=""
              onChange={(e) => e.target.value && window.api.muteFor(Number(e.target.value))}
              title="Hold all reminders for a while (they pop up when the mute ends)"
            >
              <option value="">🔔 Mute…</option>
              {[15, 30, 60, 120].map((m) => (
                <option key={m} value={m}>
                  Mute {m} min
                </option>
              ))}
            </select>
          )}
          <button className="btn primary sm" onClick={openNew} title="New reminder (Ctrl+N)">
            + New
          </button>
        </div>
      </header>

      <MarketClocks now={now} />

      {state.update.state === 'ready' && (
        <div className="banner update">
          <span>
            <b>WakeUp {state.update.version}</b> is downloaded and ready. Your reminders are kept – restart whenever convenient (it also installs
            automatically next time you quit).
          </span>
          <button className="btn primary sm" onClick={() => window.api.installUpdate()}>
            Restart &amp; update
          </button>
        </div>
      )}

      <nav className="tabs">
        {tabs.map(([id, label, count]) => (
          <button key={id} className={`tab ${view === id ? 'active' : ''}`} onClick={() => setView(id)}>
            {label}
            {count != null && <span className="count">{count}</span>}
          </button>
        ))}
      </nav>

      <main className="content">
        {view === 'today' && <TodayView state={state} now={now} onEdit={edit} />}
        {view === 'all' && <ReminderList state={state} now={now} onEdit={edit} onDuplicate={duplicate} onNew={openNew} />}
        {view === 'history' && <HistoryView state={state} now={now} />}
        {view === 'settings' && <SettingsView state={state} />}
      </main>

      {editing && (
        <ReminderEditor
          key={editing.reminder.id}
          initial={editing.reminder}
          isNew={editing.isNew}
          state={state}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
