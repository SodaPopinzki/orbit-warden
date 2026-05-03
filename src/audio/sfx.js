// SFX: pooled sound effects for weapons, pickups, hits, and UI. Implemented in Prompt 8.
export class Sfx {
  constructor() {
    this.muted = false;
  }

  play(name) {}
  setMuted(muted) {
    this.muted = muted;
  }
}

export const audio = {
  bossSpawn() {},
  bossPhase() {},
  bossKill() {},
};
