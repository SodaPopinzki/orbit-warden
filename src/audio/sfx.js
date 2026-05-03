// Web Audio SFX: oscillator-only sound effects, no audio files.

let ctx = null;
let masterGain = null;
let muted = false;

function loadSettings() {
  try {
    const raw = localStorage.getItem('orbitWarden:settings');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function ensureContext() {
  if (ctx) return ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch (e) {
    return null;
  }
  masterGain = ctx.createGain();
  const settings = loadSettings();
  muted = settings?.muted ?? false;
  masterGain.gain.value = muted ? 0 : 0.45;
  masterGain.connect(ctx.destination);
  return ctx;
}

function now() {
  return ctx ? ctx.currentTime : 0;
}

function tone(freq, duration, opts = {}) {
  const c = ensureContext();
  if (!c || muted) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, now());
  if (opts.toFreq != null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.toFreq), now() + duration);
  }
  const peak = opts.gain ?? 0.18;
  gain.gain.setValueAtTime(0.0001, now());
  gain.gain.exponentialRampToValueAtTime(peak, now() + Math.min(0.02, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, now() + duration);
  osc.connect(gain).connect(masterGain);
  osc.start();
  osc.stop(now() + duration + 0.02);
}

function noiseBurst(duration, opts = {}) {
  const c = ensureContext();
  if (!c || muted) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  const length = Math.max(1, Math.floor(c.sampleRate * duration));
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = opts.filter ?? 'highpass';
  filter.frequency.value = opts.cutoff ?? 800;
  const gain = c.createGain();
  gain.gain.value = opts.gain ?? 0.18;
  src.connect(filter).connect(gain).connect(masterGain);
  src.start();
  src.stop(now() + duration);
}

function arpeggio(freqs, step, opts = {}) {
  freqs.forEach((freq, i) => {
    setTimeout(() => tone(freq, opts.duration ?? step * 1.5, opts), i * step * 1000);
  });
}

export const audio = {
  resume() {
    const c = ensureContext();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  },
  setMuted(value) {
    muted = !!value;
    if (masterGain) masterGain.gain.value = muted ? 0 : 0.45;
  },
  isMuted() {
    return muted;
  },
  context() {
    return ensureContext();
  },
  master() {
    ensureContext();
    return masterGain;
  },

  shot() { tone(740, 0.06, { type: 'square', gain: 0.06, toFreq: 380 }); },
  beam() { tone(220, 0.18, { type: 'sawtooth', gain: 0.08, toFreq: 110 }); },
  nova() { tone(160, 0.35, { type: 'triangle', gain: 0.14, toFreq: 60 }); noiseBurst(0.2, { cutoff: 600, gain: 0.08 }); },
  missile() { tone(420, 0.25, { type: 'triangle', gain: 0.06, toFreq: 880 }); },

  hit() { tone(180, 0.08, { type: 'square', gain: 0.08, toFreq: 80 }); },
  kill() { tone(620, 0.1, { type: 'triangle', gain: 0.08, toFreq: 280 }); },
  eliteKill() { arpeggio([520, 700, 880], 0.06, { type: 'triangle', gain: 0.12 }); },

  shipHit() { noiseBurst(0.18, { cutoff: 1200, gain: 0.2 }); tone(110, 0.18, { type: 'sawtooth', gain: 0.12, toFreq: 50 }); },
  shipDeath() { tone(420, 0.6, { type: 'sawtooth', gain: 0.22, toFreq: 50 }); noiseBurst(0.5, { cutoff: 400, gain: 0.18 }); },
  dash() { noiseBurst(0.08, { cutoff: 1500, gain: 0.14 }); tone(220, 0.08, { type: 'triangle', gain: 0.08 }); },
  shieldBreak() { noiseBurst(0.14, { cutoff: 2400, gain: 0.18 }); tone(1300, 0.06, { type: 'triangle', gain: 0.05, toFreq: 220 }); },

  xp() { tone(880, 0.05, { type: 'sine', gain: 0.04 }); },
  gold() { tone(1320, 0.12, { type: 'triangle', gain: 0.08, toFreq: 1760 }); },
  shard() { arpeggio([880, 1320, 1760], 0.05, { type: 'sine', gain: 0.08 }); },

  ui() { tone(660, 0.05, { type: 'square', gain: 0.05 }); },
  uiSelect() { tone(880, 0.08, { type: 'triangle', gain: 0.07, toFreq: 1320 }); },
  levelUp() { arpeggio([523, 659, 784, 1047], 0.06, { type: 'triangle', gain: 0.1 }); },

  bossSpawn() {
    tone(60, 0.6, { type: 'sawtooth', gain: 0.22, toFreq: 30 });
    setTimeout(() => tone(880, 0.18, { type: 'sine', gain: 0.12, toFreq: 1320 }), 250);
  },
  bossPhase() {
    arpeggio([220, 330, 440, 660], 0.08, { type: 'sawtooth', gain: 0.14 });
  },
  bossKill() {
    noiseBurst(0.35, { cutoff: 200, gain: 0.28 });
    arpeggio([880, 660, 440, 220], 0.18, { type: 'triangle', gain: 0.14, duration: 0.3 });
  },

  evolution() { arpeggio([392, 494, 587, 740, 880], 0.07, { type: 'triangle', gain: 0.12 }); },
  ultimate() {
    tone(60, 0.4, { type: 'sawtooth', gain: 0.28, toFreq: 30 });
    setTimeout(() => arpeggio([1320, 990, 660, 440], 0.14, { type: 'triangle', gain: 0.14, duration: 0.4 }), 200);
  },
  relicGet() { arpeggio([880, 1108, 1320], 0.08, { type: 'sine', gain: 0.1 }); },
  waveModifier() { arpeggio([330, 440, 660], 0.06, { type: 'square', gain: 0.08 }); },
  gameOver() {
    arpeggio([330, 262, 220, 165], 0.18, { type: 'sawtooth', gain: 0.16, duration: 0.32 });
  },
};

export class Sfx {
  constructor() {}
  play(name) { audio[name]?.(); }
  setMuted(value) { audio.setMuted(value); }
}
