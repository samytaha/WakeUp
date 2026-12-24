// Sound playback: synthesised built-in tones (no asset files) and OS/custom audio files.
import type { BuiltinSound, SoundSetting, Urgency } from '../../shared/types';

let ctx: AudioContext | null = null;
const audio = () => (ctx ??= new AudioContext());

interface ToneOpts {
  /** Glide to this frequency over the note (sirens, sweeps). */
  to?: number;
  /** Attack time in seconds (default 10 ms). */
  attack?: number;
  /** Low-pass cutoff, to soften harsh waveforms. */
  lowpass?: number;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number, o: ToneOpts = {}) {
  const c = audio();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  const t0 = c.currentTime + start;
  osc.frequency.setValueAtTime(freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + (o.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node: AudioNode = osc.connect(g);
  if (o.lowpass) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lowpass;
    node = node.connect(f);
  }
  node.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** Short filtered noise burst – a knock on wood. */
function thud(start: number, gain: number) {
  const c = audio();
  const len = Math.floor(c.sampleRate * 0.08);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 700;
  f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(c.currentTime + start);
  tone(180, start, 0.12, 'sine', gain * 0.6);
}

type Group = 'Gentle' | 'Attention' | 'Urgent';
interface SoundDef {
  label: string;
  group: Group;
  play: (v: number) => void;
}

/** Record (not array) so the compiler insists every BuiltinSound has an entry. */
const SOUNDS: Record<BuiltinSound, SoundDef> = {
  // ── Gentle ───────────────────────────────────────────────
  chime: {
    label: 'Soft chime',
    group: 'Gentle',
    play: (v) => {
      tone(880, 0, 0.9, 'sine', 0.35 * v);
      tone(1318.5, 0.18, 1.1, 'sine', 0.3 * v);
    },
  },
  marimba: {
    label: 'Marimba',
    group: 'Gentle',
    play: (v) => {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        tone(f, i * 0.13, 0.45, 'sine', 0.45 * v);
        tone(f * 4, i * 0.13, 0.08, 'sine', 0.12 * v);
      });
    },
  },
  glass: {
    label: 'Glass tap',
    group: 'Gentle',
    play: (v) => {
      for (const s of [0, 0.3]) {
        tone(2093, s, 1.2, 'sine', 0.22 * v);
        tone(3136, s, 0.6, 'sine', 0.08 * v);
      }
    },
  },
  harp: {
    label: 'Harp rise',
    group: 'Gentle',
    play: (v) => [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => tone(f, i * 0.09, 1.0, 'triangle', 0.25 * v, { lowpass: 3000 })),
  },
  droplet: {
    label: 'Water drop',
    group: 'Gentle',
    play: (v) => {
      tone(600, 0, 0.18, 'sine', 0.45 * v, { to: 1400 });
      tone(800, 0.25, 0.15, 'sine', 0.3 * v, { to: 1700 });
    },
  },
  // ── Attention ────────────────────────────────────────────
  bell: {
    label: 'Desk bell',
    group: 'Attention',
    play: (v) => {
      for (const s of [0, 0.55]) {
        tone(660, s, 1.4, 'sine', 0.45 * v);
        tone(1320, s, 0.9, 'sine', 0.18 * v);
        tone(1980, s, 0.5, 'sine', 0.08 * v);
      }
    },
  },
  dingdong: {
    label: 'Ding-dong',
    group: 'Attention',
    play: (v) => {
      tone(659.25, 0, 1.0, 'sine', 0.45 * v);
      tone(1318.5, 0, 0.5, 'sine', 0.1 * v);
      tone(523.25, 0.45, 1.4, 'sine', 0.45 * v);
      tone(1046.5, 0.45, 0.6, 'sine', 0.1 * v);
    },
  },
  pulse: {
    label: 'Triple pulse',
    group: 'Attention',
    play: (v) => {
      for (let i = 0; i < 3; i++) tone(1046.5, i * 0.22, 0.16, 'triangle', 0.5 * v);
    },
  },
  sonar: {
    label: 'Sonar ping',
    group: 'Attention',
    play: (v) => {
      tone(1200, 0, 1.6, 'sine', 0.45 * v, { attack: 0.005 });
      tone(1200, 0.45, 1.2, 'sine', 0.12 * v); // echo
    },
  },
  phone: {
    label: 'Desk phone',
    group: 'Attention',
    // Classic ring: 440 / 480 Hz warbled at ~20 Hz, three short bursts.
    play: (v) => {
      for (const s of [0, 0.5, 1.0]) {
        for (let i = 0; i < 8; i++) tone(i % 2 ? 480 : 440, s + i * 0.045, 0.05, 'sine', 0.35 * v, { attack: 0.003 });
      }
    },
  },
  knock: {
    label: 'Door knock',
    group: 'Attention',
    play: (v) => [0, 0.16, 0.42].forEach((s) => thud(s, 0.9 * v)),
  },
  gong: {
    label: 'Gong',
    group: 'Attention',
    play: (v) => {
      // Inharmonic partials give the metallic body.
      [
        [110, 0.5],
        [176, 0.3],
        [261, 0.2],
        [392, 0.12],
      ].forEach(([f, g]) => tone(f, 0, 2.6, 'sine', 0.6 * g * v, { attack: 0.02 }));
      tone(55, 0, 2.6, 'sine', 0.15 * v, { attack: 0.05 });
    },
  },
  // ── Urgent ───────────────────────────────────────────────
  alarm: {
    label: 'Urgent alarm',
    group: 'Urgent',
    play: (v) => {
      for (let i = 0; i < 8; i++) tone(i % 2 ? 660 : 990, i * 0.14, 0.13, 'square', 0.22 * v);
    },
  },
  siren: {
    label: 'Siren',
    group: 'Urgent',
    play: (v) => {
      for (let i = 0; i < 3; i++) {
        tone(600, i * 0.7, 0.35, 'sawtooth', 0.3 * v, {
          to: 1200,
          attack: 0.03,
          lowpass: 2500,
        });
        tone(1200, i * 0.7 + 0.35, 0.35, 'sawtooth', 0.3 * v, {
          to: 600,
          attack: 0.03,
          lowpass: 2500,
        });
      }
    },
  },
  buzzer: {
    label: 'Buzzer',
    group: 'Urgent',
    play: (v) => {
      for (const s of [0, 0.55])
        tone(155, s, 0.42, 'sawtooth', 0.5 * v, {
          attack: 0.005,
          lowpass: 1800,
        });
    },
  },
  klaxon: {
    label: 'Klaxon',
    group: 'Urgent',
    play: (v) => {
      for (let i = 0; i < 3; i++) {
        tone(330, i * 0.5, 0.38, 'square', 0.2 * v, { to: 260, lowpass: 1500 });
        tone(392, i * 0.5, 0.38, 'square', 0.12 * v, {
          to: 310,
          lowpass: 1500,
        });
      }
    },
  },
  trill: {
    label: 'Rapid trill',
    group: 'Urgent',
    play: (v) => {
      for (let i = 0; i < 20; i++)
        tone(i % 2 ? 1568 : 1975.5, i * 0.06, 0.055, 'triangle', 0.35 * v, {
          attack: 0.003,
        });
    },
  },
};

export const BUILTIN_SOUNDS = (Object.entries(SOUNDS) as [BuiltinSound, SoundDef][]).map(([id, s]) => ({ id, label: s.label, group: s.group }));
export const SOUND_GROUPS: Group[] = ['Gentle', 'Attention', 'Urgent'];

export function playBuiltin(kind: BuiltinSound, volume: number) {
  const v = Math.max(0.0002, volume);
  void audio().resume();
  (SOUNDS[kind] ?? SOUNDS.bell).play(v);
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
