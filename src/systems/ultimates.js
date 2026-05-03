import { ULTIMATE_DEFINITIONS } from '../data/ultimates.js';

export class UltimateManager {
  constructor() {
    this.equipped = null;
  }

  equip(id) {
    if (!ULTIMATE_DEFINITIONS[id]) {
      return false;
    }

    this.equipped = id;
    return true;
  }

  ready(state) {
    return Boolean(this.equipped && (state.ultimateCharge ?? 0) >= 100);
  }

  activate(state) {
    if (!this.ready(state) || !state.ship?.alive) {
      return false;
    }

    ULTIMATE_DEFINITIONS[this.equipped].activate(state);
    state.ultimateCharge = 0;
    state.flags.ultimateReadyFlashUntil = state.now + 1.2;
    state.shake?.add(22, 0.45);
    state.effects?.spawn(state.ship.position, 100, {
      color: 0xffcc55,
      life: 1,
      speed: 24,
      size: 1.8,
    });
    return true;
  }
}
