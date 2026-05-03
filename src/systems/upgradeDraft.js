import { UpgradeSystem } from './upgrades.js';

export class UpgradeDraft extends UpgradeSystem {
  get choices() {
    return this.cards;
  }

  roll(state) {
    return this.generateCards(state);
  }
}
