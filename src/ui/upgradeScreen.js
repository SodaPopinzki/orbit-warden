import { drawUpgradeScreen, clearUpgradeScreen } from '../render/upgradeScreen.js';

export class UpgradeScreen {
  constructor(root, onSelect = () => {}) {
    this.root = root;
    this.onSelect = onSelect;
  }

  show(choices) {
    drawUpgradeScreen(this.root, choices, this.onSelect);
  }

  hide() {
    clearUpgradeScreen(this.root);
  }
}
