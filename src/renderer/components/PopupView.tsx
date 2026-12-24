import { useEffect, useRef, useState } from 'react';
import type { PopupAction, PopupPayload } from '../../shared/types';
import { fmtRelative, fmtTime, fmtZoneTime, isLocalZone, zoneLabel } from '../lib/format';
import { useNow } from '../lib/hooks';
import { playReminderSound } from '../lib/sound';
import { Flag } from './Flag';
import { URGENCY_LABEL } from './ui';

const SNOOZE_OPTIONS = [5, 10, 15, 30, 60];

export function PopupView({ pendingKey }: { pendingKey: string }) {
  const [data, setData] = useState<PopupPayload | null | undefined>(undefined);
  const [customOpen, setCustomOpen] = useState(false);
  const [customMins, setCustomMins] = useState('');
  const [silenced, setSilenced] = useState(false);
  const acted = useRef(false);
  const now = useNow(1000);

  useEffect(() => {
    void window.api.popupGet(pendingKey).then(setData);
  }, [pendingKey]);

  // Sound on appear; critical reminders repeat until acknowledged or silenced.
  useEffect(() => {
    if (!data || silenced) return;
    const { reminder, settings } = data;
    const play = () => playReminderSound(reminder.sound, settings.volume, reminder.urgency);
    if (!acted.current) void play();
    if (reminder.urgency !== 'high' || !settings.highRepeatSeconds || !reminder.sound.enabled) return;
    const id = setInterval(play, settings.highRepeatSeconds * 1000);
    return () => clearInterval(id);
  }, [data, silenced]);

  const act = (a: PopupAction) => {
    if (acted.current) return;
    acted.current = true;
    setSilenced(true);
    void window.api.popupAct(pendingKey, a);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!data || (e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'Enter' || e.key.toLowerCase() === 'd') act({ type: 'done' });
      if (e.key.toLowerCase() === 's') act({ type: 'snooze', minutes: data.reminder.snoozeMinutes });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data]);

  if (data === undefined) return <div className="popup loading" />;
  if (data === null) return <div className="popup loading">This reminder was already handled.</div>;

  const { reminder: r, pending: p, tag } = data;
  const late = now - p.scheduledFor > 2 * 60_000 && p.snoozeCount === 0;
  const snooze = r.snoozeMinutes;

  return (
    <div className={`popup u-${r.urgency}`}>
      <div className="popup-band">
        <span className="popup-urgency">{r.urgency === 'high' ? '⚠ CRITICAL' : URGENCY_LABEL[r.urgency].toUpperCase()}</span>
        {p.test && <span className="pill test">TEST</span>}
        <span className="popup-clock mono">{fmtTime(now, true)}</span>
      </div>

      <div className="popup-body">
        <div className="popup-tag">
          <Flag tag={tag} size={30} />
          <span>{tag?.label ?? 'Reminder'}</span>
        </div>
        <h1 className="popup-title">{r.title}</h1>
        {r.notes && <p className="popup-notes">{r.notes}</p>}
        <div className="popup-meta">
          Scheduled {fmtTime(p.scheduledFor)}
          {!isLocalZone(r.timezone) && ` (${fmtZoneTime(p.scheduledFor, r.timezone)} ${zoneLabel(r.timezone)})`}
          {late && <span className="late"> · late by {fmtRelative(p.scheduledFor, now).replace(' ago', '')}</span>}
          {p.snoozeCount > 0 && <span> · snoozed {p.snoozeCount}×</span>}
        </div>
      </div>

      {customOpen ? (
        <div className="popup-actions custom">
          {SNOOZE_OPTIONS.map((m) => (
            <button key={m} className="btn ghost" onClick={() => act({ type: 'snooze', minutes: m })}>
              {m}m
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={1440}
            placeholder="min"
            value={customMins}
            onChange={(e) => setCustomMins(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && Number(customMins) > 0 && act({ type: 'snooze', minutes: Number(customMins) })}
          />
          <button className="btn ghost" disabled={!(Number(customMins) > 0)} onClick={() => act({ type: 'snooze', minutes: Number(customMins) })}>
            Go
          </button>
          <button className="icon-btn" onClick={() => setCustomOpen(false)} title="Back">
            ←
          </button>
        </div>
      ) : (
        <div className="popup-actions">
          <button className="btn done" onClick={() => act({ type: 'done' })} autoFocus>
            ✓ Done
          </button>
          <button className="btn snooze" onClick={() => act({ type: 'snooze', minutes: snooze })}>
            Snooze {snooze}m
          </button>
          <button className="btn ghost" onClick={() => setCustomOpen(true)}>
            Snooze…
          </button>
          {r.sound.enabled && !silenced && r.urgency === 'high' && (
            <button className="icon-btn" title="Stop the repeating sound" onClick={() => setSilenced(true)}>
              🔇
            </button>
          )}
        </div>
      )}
    </div>
  );
}
