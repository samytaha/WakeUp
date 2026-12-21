// Sound playback: synthesised built-in tones (no asset files) and OS/custom audio files.
import type { BuiltinSound, SoundSetting, Urgency } from '../../shared/types';

let ctx: AudioContext | null = null;
const audio = () => (ctx ??= new AudioContext());

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number) {
  const c = audio();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = c.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const BUILTIN_SOUNDS: { id: BuiltinSound; label: string }[] = [
  { id: 'chime', label: 'Soft chime' },
  { id: 'bell', label: 'Desk bell' },
  { id: 'pulse', label: 'Triple pulse' },
  { id: 'alarm', label: 'Urgent alarm' },
];

export function playBuiltin(kind: BuiltinSound, volume: number) {
  const v = Math.max(0.0002, volume);
  void audio().resume();
  switch (kind) {
    case 'chime':
      tone(880, 0, 0.9, 'sine', 0.35 * v);
      tone(1318.5, 0.18, 1.1, 'sine', 0.3 * v);
      break;
    case 'bell':
      for (const s of [0, 0.55]) {
        tone(660, s, 1.4, 'sine', 0.45 * v);
        tone(1320, s, 0.9, 'sine', 0.18 * v);
        tone(1980, s, 0.5, 'sine', 0.08 * v);
      }
      break;
    case 'pulse':
      for (let i = 0; i < 3; i++) tone(1046.5, i * 0.22, 0.16, 'triangle', 0.5 * v);
      break;
    case 'alarm':
      for (let i = 0; i < 8; i++) tone(i % 2 ? 660 : 990, i * 0.14, 0.13, 'square', 0.22 * v);
      break;
  }
}

/** Play a reminder's sound. High urgency plays at full volume, others slightly softer. */
export async function playReminderSound(s: SoundSetting, volume: number, urgency: Urgency) {
  if (!s.enabled) return;
  const v = volume * (urgency === 'high' ? 1 : 0.75);
  if (s.source !== 'builtin' && s.file) {
    try {
      const url = await window.api.loadSound(s.file, v);
      if (url === null) return; // played natively by the main process (or file missing)
      const el = new Audio(url);
      el.volume = Math.min(1, v);
      await el.play();
      return;
    } catch {
      /* fall back to the built-in tone below */
    }
  }
  playBuiltin(s.builtin, v);
}
