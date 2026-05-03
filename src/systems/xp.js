export class XPSystem {
  constructor() {
    this.xp = 0;
    this.level = 1;
    this.xpToNext = 8;
    this.pendingLevelUp = false;
    this.totalEarned = 0;
  }

  curve(level) {
    return 8 + level * 6 + Math.floor(Math.pow(level, 1.35));
  }

  add(amount) {
    this.totalEarned += amount;
    this.xp += amount;

    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = this.curve(this.level);
      this.pendingLevelUp = true;
    }
  }
}
