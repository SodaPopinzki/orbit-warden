import { audio } from './sfx.js';

const BIOME_FREQS = {
  reefs: 110,
  tundra: 87,
  volcanic: 147,
  forest: 73,
  crystal: 196,
};

const FADE_TIME = 0.6;

export class Music {
  constructor() {
    this.layers = null;
    this.currentBiomeId = null;
    this.bossLayerActive = false;
  }

  build() {
    const ctx = audio.context();
    const master = audio.master();
    if (!ctx || !master) return null;

    const padGain = ctx.createGain();
    padGain.gain.value = 0;
    padGain.connect(master);

    const bossGain = ctx.createGain();
    bossGain.gain.value = 0;
    bossGain.connect(master);

    const padA = ctx.createOscillator();
    padA.type = 'sine';
    padA.frequency.value = 110;
    const padB = ctx.createOscillator();
    padB.type = 'sine';
    padB.frequency.value = 110 * 1.5;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 600;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.04;
    lfo.connect(lfoGain).connect(padGain.gain);

    padA.connect(padFilter).connect(padGain);
    padB.connect(padFilter);
    padA.start();
    padB.start();
    lfo.start();

    const kick = ctx.createOscillator();
    kick.type = 'triangle';
    kick.frequency.value = 90;
    const kickGain = ctx.createGain();
    kickGain.gain.value = 0;
    kick.connect(kickGain).connect(bossGain);
    kick.start();

    return { padA, padB, padFilter, padGain, bossGain, kick, kickGain, lfo, lfoGain };
  }

  setBiome(biomeId) {
    if (this.currentBiomeId === biomeId) return;
    if (!this.layers) {
      this.layers = this.build();
      if (!this.layers) return;
    }
    const ctx = audio.context();
    if (!ctx) return;
    const freq = BIOME_FREQS[biomeId] ?? 110;
    const now = ctx.currentTime;
    this.layers.padA.frequency.cancelScheduledValues(now);
    this.layers.padB.frequency.cancelScheduledValues(now);
    this.layers.padA.frequency.linearRampToValueAtTime(freq, now + FADE_TIME);
    this.layers.padB.frequency.linearRampToValueAtTime(freq * 1.5, now + FADE_TIME);
    const target = audio.isMuted() ? 0 : 0.06;
    this.layers.padGain.gain.cancelScheduledValues(now);
    this.layers.padGain.gain.linearRampToValueAtTime(target, now + FADE_TIME);
    this.currentBiomeId = biomeId;
  }

  setBossLayer(active) {
    if (!this.layers) return;
    this.bossLayerActive = !!active;
    const ctx = audio.context();
    if (!ctx) return;
    const target = active && !audio.isMuted() ? 0.05 : 0;
    this.layers.bossGain.gain.cancelScheduledValues(ctx.currentTime);
    this.layers.bossGain.gain.linearRampToValueAtTime(target, ctx.currentTime + 0.4);
  }

  pulseKick() {
    if (!this.layers || !this.bossLayerActive || audio.isMuted()) return;
    const ctx = audio.context();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.layers.kickGain.gain.cancelScheduledValues(now);
    this.layers.kickGain.gain.setValueAtTime(0.0001, now);
    this.layers.kickGain.gain.exponentialRampToValueAtTime(0.6, now + 0.01);
    this.layers.kickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  }

  stop() {
    if (!this.layers) return;
    const ctx = audio.context();
    if (!ctx) return;
    this.layers.padGain.gain.cancelScheduledValues(ctx.currentTime);
    this.layers.padGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
    this.layers.bossGain.gain.cancelScheduledValues(ctx.currentTime);
    this.layers.bossGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
    this.bossLayerActive = false;
    this.currentBiomeId = null;
  }

  update(dt, state) {
    if (!this.layers || !this.bossLayerActive) {
      this.kickTimer = 0;
      return;
    }
    this.kickTimer = (this.kickTimer ?? 0) - dt;
    if (this.kickTimer <= 0) {
      this.kickTimer = 60 / 90;
      this.pulseKick();
    }
  }
}

export const music = new Music();
