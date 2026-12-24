import { useEffect, useMemo, useState } from "react";
import { DEFAULT_SOUND_FOR, SNOOZE_CHOICES } from "../../shared/defaults";
import {
  isOnce,
  localZone,
  nextOccurrence,
  parseDate,
  parseTime,
  zonedDateTime,
} from "../../shared/schedule";
import type {
  AppState,
  Reminder,
  SoundFile,
  Urgency,
} from "../../shared/types";
import {
  dayLabel,
  dayShort,
  fmtRelative,
  fmtTime,
  fmtZoneTime,
  isLocalZone,
  WEEK_ORDER,
  zoneLabel,
} from "../lib/format";
import { BUILTIN_SOUNDS, playReminderSound } from "../lib/sound";
import { Flag } from "./Flag";
import { Chips, Toggle, URGENCY_LABEL } from "./ui";

interface Props {
  initial: Reminder;
  isNew: boolean;
  state: AppState;
  onClose: () => void;
}

export function ReminderEditor({ initial, isNew, state, onClose }: Props) {
  const [r, setR] = useState<Reminder>(initial);
  const [systemSounds, setSystemSounds] = useState<SoundFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Reminder>) =>
    setR((prev) => ({ ...prev, ...patch }));
  const tag = state.tags.find((t) => t.id === r.tagId);

  useEffect(() => {
    if (r.sound.source === "system" && !systemSounds)
      void window.api.listSystemSounds().then(setSystemSounds);
  }, [r.sound.source, systemSounds]);

  const save = async () => {
    const times = [...new Set(r.times.filter((t) => parseTime(t)))].sort();
    if (!r.title.trim()) return setError("Give the reminder a title.");
    if (!times.length) return setError("Add at least one time.");
    if (once) {
      if (!parseDate(r.date)) return setError("Pick a date.");
      if (r.enabled && !nextOccurrence({ ...r, times }, Date.now()))
        return setError("That date and time have already passed.");
    } else if (!r.days.length) return setError("Pick at least one day.");
    if (r.sound.enabled && r.sound.source !== "builtin" && !r.sound.file)
      return setError("Choose a sound file, or switch to a built-in sound.");
    await window.api.saveReminder({ ...r, title: r.title.trim(), times });
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void save();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const setUrgency = (u: Urgency) => {
    const followDefault =
      r.sound.source === "builtin" &&
      r.sound.builtin === DEFAULT_SOUND_FOR[r.urgency];
    set({
      urgency: u,
      sound: followDefault
        ? { ...r.sound, builtin: DEFAULT_SOUND_FOR[u] }
        : r.sound,
    });
  };

  const once = isOnce(r);
  const setRepeat = (repeat: "weekly" | "once") => {
    if (repeat === "weekly") return set({ repeat });
    // Default a new one-off to the first listed time today, or tomorrow if that has passed.
    const today = zonedDateTime(Date.now(), r.timezone);
    const first = [...r.times].filter((t) => parseTime(t)).sort()[0] ?? "09:00";
    set({
      repeat,
      date:
        r.date ??
        (first > today.time
          ? today.date
          : zonedDateTime(Date.now(), r.timezone, 86_400_000).date),
    });
  };
  /** One-off "in N minutes" from now, in the reminder's time zone. */
  const inMinutes = (n: number) => {
    const { date, time } = zonedDateTime(Date.now(), r.timezone, n * 60_000);
    set({ repeat: "once", date, times: [time] });
  };

  const toggleDay = (d: number) =>
    set({
      days: r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d],
    });

  const zoneOptions = useMemo(() => {
    const zones = new Set<string>(["local"]);
    if (tag?.timezone) zones.add(tag.timezone);
    for (const t of state.tags) if (t.timezone) zones.add(t.timezone);
    if (r.timezone) zones.add(r.timezone);
    return [...zones];
  }, [state.tags, tag, r.timezone]);

  const preview = nextOccurrence(
    { ...r, enabled: true, times: r.times.filter((t) => parseTime(t)) },
    Date.now(),
  );

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={`modal editor u-${r.urgency}`}
        role="dialog"
        aria-label={isNew ? "New reminder" : "Edit reminder"}
      >
        <header className="modal-head">
          <h2>{isNew ? "New reminder" : "Edit reminder"}</h2>
          <Toggle
            checked={r.enabled}
            onChange={(v) => set({ enabled: v })}
            label="Enabled"
          />
        </header>

        <div className="modal-body">
          <label className="field">
            <span>Action</span>
            <input
              autoFocus
              value={r.title}
              placeholder="e.g. Call client XYZ – offer AUD/USD"
              onChange={(e) => set({ title: e.target.value })}
              maxLength={300}
            />
          </label>
          <label className="field">
            <span>Notes</span>
            <textarea
              rows={2}
              value={r.notes ?? ""}
              placeholder="Optional detail shown on the popup"
              onChange={(e) => set({ notes: e.target.value })}
            />
          </label>

          <div className="field">
            <span>Market</span>
            <div className="tag-grid">
              {state.tags.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  className={`tag-option ${r.tagId === t.id ? "active" : ""}`}
                  onClick={() => set({ tagId: t.id })}
                >
                  <Flag tag={t} size={20} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span>Urgency</span>
            <div className="urgency-picker">
              {(["low", "medium", "high"] as Urgency[]).map((u) => (
                <button
                  type="button"
                  key={u}
                  className={`urgency-option u-${u} ${r.urgency === u ? "active" : ""}`}
                  onClick={() => setUrgency(u)}
                >
                  {URGENCY_LABEL[u]}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span>Repeat</span>
            <div className="repeat-row">
              <Chips
                options={["weekly", "once"] as const}
                value={once ? "once" : "weekly"}
                onChange={setRepeat}
                render={(v) => (v === "weekly" ? "Every week" : "One-off")}
              />
              <span className="day-presets">
                <span className="muted">Quick one-off:</span>
                {[15, 30, 60].map((n) => (
                  <button
                    type="button"
                    key={n}
                    className="btn link"
                    onClick={() => inMinutes(n)}
                  >
                    in {n < 60 ? `${n}m` : `${n / 60}h`}
                  </button>
                ))}
              </span>
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <span>{once ? "Time(s)" : "Times"}</span>
              <div className="times">
                {r.times.map((t, i) => (
                  <span key={i} className="time-input">
                    <input
                      type="time"
                      value={t}
                      onChange={(e) =>
                        set({
                          times: r.times.map((x, j) =>
                            j === i ? e.target.value : x,
                          ),
                        })
                      }
                    />
                    {r.times.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn"
                        title="Remove time"
                        onClick={() =>
                          set({ times: r.times.filter((_, j) => j !== i) })
                        }
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
                <button
                  type="button"
                  className="btn ghost xs"
                  onClick={() =>
                    set({
                      times: [
                        ...r.times,
                        r.times[r.times.length - 1] ?? "09:00",
                      ],
                    })
                  }
                >
                  + Add time
                </button>
              </div>
            </div>

            <label className="field">
              <span>Time zone</span>
              <select
                value={r.timezone}
                onChange={(e) => set({ timezone: e.target.value })}
              >
                {zoneOptions.map((z) => (
                  <option key={z} value={z}>
                    {z === "local"
                      ? `My local time (${localZone()})`
                      : `${zoneLabel(z)} market time (${z})`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {once ? (
            <label className="field">
              <span>Date</span>
              <input
                type="date"
                className="date-input"
                value={r.date ?? ""}
                min={zonedDateTime(Date.now(), r.timezone).date}
                onChange={(e) => set({ date: e.target.value })}
              />
            </label>
          ) : (
            <div className="field">
              <span>Days</span>
              <div className="days">
                {WEEK_ORDER.map((d) => (
                  <button
                    type="button"
                    key={d}
                    className={`day ${r.days.includes(d) ? "active" : ""}`}
                    onClick={() => toggleDay(d)}
                  >
                    {dayShort(d)}
                  </button>
                ))}
                <span className="day-presets">
                  <button
                    type="button"
                    className="btn link"
                    onClick={() => set({ days: [1, 2, 3, 4, 5] })}
                  >
                    Weekdays
                  </button>
                  <button
                    type="button"
                    className="btn link"
                    onClick={() => set({ days: [0, 1, 2, 3, 4, 5, 6] })}
                  >
                    Every day
                  </button>
                </span>
              </div>
            </div>
          )}

          <div className="grid-2">
            <div className="field">
              <span>Default snooze</span>
              <Chips
                options={SNOOZE_CHOICES}
                value={r.snoozeMinutes}
                onChange={(v) => set({ snoozeMinutes: v })}
                render={(v) => `${v}m`}
              />
            </div>

            <div className="field">
              <span className="field-row">
                Sound{" "}
                <Toggle
                  checked={r.sound.enabled}
                  onChange={(v) => set({ sound: { ...r.sound, enabled: v } })}
                  label="Sound"
                />
              </span>
              {r.sound.enabled && (
                <div className="sound-config">
                  <Chips
                    options={["builtin", "system", "custom"] as const}
                    value={r.sound.source}
                    onChange={(v) =>
                      set({
                        sound: {
                          ...r.sound,
                          source: v,
                          file: v === r.sound.source ? r.sound.file : undefined,
                          fileName:
                            v === r.sound.source ? r.sound.fileName : undefined,
                        },
                      })
                    }
                    render={(v) =>
                      ({
                        builtin: "Built-in",
                        system: "System",
                        custom: "File…",
                      })[v]
                    }
                  />
                  <div className="sound-row">
                    {r.sound.source === "builtin" && (
                      <select
                        value={r.sound.builtin}
                        onChange={(e) =>
                          set({
                            sound: {
                              ...r.sound,
                              builtin: e.target.value as never,
                            },
                          })
                        }
                      >
                        {BUILTIN_SOUNDS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    )}
                    {r.sound.source === "system" && (
                      <select
                        value={r.sound.file ?? ""}
                        onChange={(e) => {
                          const f = systemSounds?.find(
                            (s) => s.path === e.target.value,
                          );
                          set({
                            sound: {
                              ...r.sound,
                              file: f?.path,
                              fileName: f?.name,
                            },
                          });
                        }}
                      >
                        <option value="">
                          {systemSounds?.length === 0
                            ? "No system sounds found"
                            : "Choose…"}
                        </option>
                        {systemSounds?.map((s) => (
                          <option key={s.path} value={s.path}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {r.sound.source === "custom" && (
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={async () => {
                          const f = await window.api.chooseSoundFile();
                          if (f)
                            set({
                              sound: {
                                ...r.sound,
                                file: f.path,
                                fileName: f.name,
                              },
                            });
                        }}
                      >
                        {r.sound.fileName ?? "Choose .wav / .mp3…"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      title="Preview sound"
                      onClick={() =>
                        playReminderSound(
                          r.sound,
                          state.settings.volume,
                          r.urgency,
                        )
                      }
                    >
                      ▶
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="preview">
            {preview ? (
              <>
                Next:{" "}
                <b>
                  {dayLabel(preview, Date.now())} {fmtTime(preview)}
                </b>{" "}
                your time ({fmtRelative(preview, Date.now())})
                {!isLocalZone(r.timezone) && (
                  <>
                    {" "}
                    · {fmtZoneTime(preview, r.timezone)} in{" "}
                    {zoneLabel(r.timezone)}
                  </>
                )}
              </>
            ) : once ? (
              "This one-off has already fired."
            ) : (
              "This reminder has no upcoming trigger."
            )}
          </div>
          {error && <div className="error">{error}</div>}
        </div>

        <footer className="modal-foot">
          {!isNew && (
            <>
              <button
                className="btn danger ghost"
                onClick={async () => {
                  await window.api.deleteReminder(r.id);
                  onClose();
                }}
              >
                Delete
              </button>
              <button
                className="btn ghost"
                onClick={() => window.api.testReminder(r.id)}
                title="Show the saved version of this popup now"
              >
                Test popup
              </button>
            </>
          )}
          <span className="spacer" />
          <button className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={save} title="Ctrl+Enter">
            Save
          </button>
        </footer>
      </div>
    </div>
  );
}
