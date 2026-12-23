import { useState } from 'react';
import { newId, SNOOZE_CHOICES } from '../../shared/defaults';
import type { AppState, Settings, Tag, UpdateStatus } from '../../shared/types';
import { dayLabel, fmtTime, zoneLabel } from '../lib/format';
import { playBuiltin } from '../lib/sound';
import { Flag } from './Flag';
import { Chips, Toggle } from './ui';

function updateText(u: UpdateStatus): string {
  const when = u.checkedAt ? ` (checked ${dayLabel(u.checkedAt, Date.now()).toLowerCase()} ${fmtTime(u.checkedAt)})` : '';
  switch (u.state) {
    case 'checking': return 'Checking for updates…';
    case 'none': return `You have the latest version${when}.`;
    case 'downloading': return `Downloading ${u.version ?? 'update'}… ${u.percent ?? 0}%`;
    case 'ready': return `Version ${u.version} is ready to install.`;
    case 'error': return `Couldn't check for updates: ${u.error}${when}`;
    case 'unsupported': return u.error ?? 'Automatic updates are not available for this build.';
    default: return 'Checks automatically a few minutes after start-up, then every 6 hours.';
  }
}

const ZONES: string[] = (Intl as any).supportedValuesOf?.('timeZone') ?? [];

export function SettingsView({ state }: { state: AppState }) {
  const s = state.settings;
  const update = (patch: Partial<Settings>) => window.api.updateSettings(patch);
  const [shortcut, setShortcut] = useState(s.globalShortcut);
  const [message, setMessage] = useState<string | null>(null);
  const [newTag, setNewTag] = useState<Tag>({ id: '', label: '', flag: null, code: '', color: '#0ea5e9', emoji: '', builtin: false });

  const run = async (fn: () => Promise<string | null>) => {
    try {
      const m = await fn();
      if (m) setMessage(m);
    } catch (e) {
      setMessage(`Failed: ${(e as Error).message}`);
    }
  };

  const addTag = async () => {
    if (!newTag.label.trim()) return;
    await window.api.saveTag({ ...newTag, id: `c-${newId()}`, label: newTag.label.trim(), emoji: newTag.emoji || undefined, timezone: newTag.timezone || undefined });
    setNewTag({ ...newTag, label: '', code: '', emoji: '', timezone: '' });
  };

  return (
    <div className="settings">
      <section className="card">
        <h3>Updates &amp; backups</h3>
        {state.loadNote && <p className="notice">{state.loadNote}</p>}
        <div className="setting">
          <div>
            <b>WakeUp {state.currentVersion}</b>
            <p>{updateText(state.update)}</p>
            <p>Updates never touch your reminders, tags, sounds or history – they live in your user data folder, and a backup is saved automatically before a new version first opens them.</p>
          </div>
          <span className="field-row">
            {state.update.state === 'ready' ? (
              <button className="btn primary sm" onClick={() => window.api.installUpdate()}>
                Restart &amp; update
              </button>
            ) : (
              <button
                className="btn ghost sm"
                disabled={['unsupported', 'checking', 'downloading'].includes(state.update.state)}
                onClick={() => window.api.checkForUpdates()}
              >
                Check now
              </button>
            )}
          </span>
        </div>
        <div className="setting">
          <div>
            <b>Backups</b>
            <p>
              Saves a fresh backup now and opens the folder (last 10 kept): <code>{state.backupDir}</code>
            </p>
          </div>
          <button className="btn ghost sm" onClick={() => window.api.openBackups()}>
            Back up &amp; open folder
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Reminders</h3>
        <div className="setting">
          <div>
            <b>Default snooze</b>
            <p>Used for new reminders and for “Snooze all”.</p>
          </div>
          <Chips options={SNOOZE_CHOICES} value={s.defaultSnooze} onChange={(v) => update({ defaultSnooze: v })} render={(v) => `${v}m`} />
        </div>
        <div className="setting">
          <div>
            <b>Catch-up window</b>
            <p>After sleep or a restart, reminders missed within this window still pop up. Older ones are logged as missed.</p>
          </div>
          <select value={s.catchUpMinutes} onChange={(e) => update({ catchUpMinutes: Number(e.target.value) })}>
            {[15, 30, 60, 120, 240, 720].map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : `${m / 60} h`}
              </option>
            ))}
          </select>
        </div>
        <div className="setting">
          <div>
            <b>Critical reminders repeat sound</b>
            <p>A critical popup keeps re-playing its sound until you act on it.</p>
          </div>
          <select value={s.highRepeatSeconds} onChange={(e) => update({ highRepeatSeconds: Number(e.target.value) })}>
            <option value={0}>Off</option>
            {[10, 20, 30, 60].map((n) => (
              <option key={n} value={n}>
                Every {n}s
              </option>
            ))}
          </select>
        </div>
        <div className="setting">
          <div>
            <b>Volume</b>
            <p>Master volume for reminder sounds.</p>
          </div>
          <span className="field-row">
            <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => update({ volume: Number(e.target.value) })} />
            <button className="icon-btn" title="Test" onClick={() => playBuiltin('bell', s.volume)}>
              ▶
            </button>
          </span>
        </div>
      </section>

      <section className="card">
        <h3>App</h3>
        <div className="setting">
          <div>
            <b>Launch at login</b>
            <p>Start hidden in the tray when you sign in.</p>
          </div>
          <Toggle checked={s.autoStart} onChange={(v) => update({ autoStart: v })} />
        </div>
        <div className="setting">
          <div>
            <b>Start hidden</b>
            <p>Open straight to the tray icon instead of showing this window.</p>
          </div>
          <Toggle checked={s.startHidden} onChange={(v) => update({ startHidden: v })} />
        </div>
        <div className="setting">
          <div>
            <b>Quick-add shortcut (global)</b>
            <p>
              Works from any app. Inside this window, <kbd>Ctrl</kbd>+<kbd>N</kbd> also works. Format: <code>CommandOrControl+Alt+R</code>
            </p>
            {state.shortcutError && <p className="error">{state.shortcutError}</p>}
          </div>
          <span className="field-row">
            <input value={shortcut} onChange={(e) => setShortcut(e.target.value)} className="mono" />
            <button className="btn ghost sm" disabled={shortcut === s.globalShortcut} onClick={() => update({ globalShortcut: shortcut.trim() })}>
              Apply
            </button>
          </span>
        </div>
      </section>

      <section className="card">
        <h3>Market tags</h3>
        <div className="tag-list">
          {state.tags.map((t) => (
            <span key={t.id} className="tag-item">
              <Flag tag={t} size={20} />
              {t.label}
              {t.timezone && <span className="muted">· {zoneLabel(t.timezone)}</span>}
              {!t.builtin && (
                <button className="icon-btn" title="Delete tag (its reminders move to Asia / Multi)" onClick={() => window.api.deleteTag(t.id)}>
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
        <div className="add-tag">
          <input placeholder="Label (e.g. Philippines, FX desk)" value={newTag.label} onChange={(e) => setNewTag({ ...newTag, label: e.target.value })} />
          <input placeholder="Code" maxLength={3} className="narrow" value={newTag.code} onChange={(e) => setNewTag({ ...newTag, code: e.target.value.toUpperCase() })} />
          <input type="color" value={newTag.color} onChange={(e) => setNewTag({ ...newTag, color: e.target.value })} title="Badge colour" />
          <input placeholder="Emoji (opt.)" className="narrow" value={newTag.emoji} onChange={(e) => setNewTag({ ...newTag, emoji: e.target.value })} />
          <input list="zones" placeholder="Market time zone (opt.)" value={newTag.timezone ?? ''} onChange={(e) => setNewTag({ ...newTag, timezone: e.target.value })} />
          <datalist id="zones">
            {ZONES.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
          <span className="preview-flag">
            <Flag tag={{ ...newTag, emoji: newTag.emoji || undefined }} size={22} />
          </span>
          <button className="btn primary sm" disabled={!newTag.label.trim()} onClick={addTag}>
            Add tag
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Data</h3>
        <div className="setting">
          <div>
            <b>Export / import</b>
            <p>Reminders and custom tags as JSON. Import can merge (same IDs are overwritten) or replace everything.</p>
          </div>
          <span className="field-row">
            <button className="btn ghost sm" onClick={() => run(() => window.api.exportData())}>
              Export…
            </button>
            <button className="btn ghost sm" onClick={() => run(() => window.api.importData('merge'))}>
              Import (merge)…
            </button>
            <button className="btn ghost sm" onClick={() => run(() => window.api.importData('replace'))}>
              Import (replace)…
            </button>
          </span>
        </div>
        {message && <p className="notice">{message}</p>}
        <p className="muted small">
          Data file: <code>{state.dataPath}</code>
        </p>
      </section>
    </div>
  );
}
