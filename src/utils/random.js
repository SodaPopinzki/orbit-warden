// Random: deterministic seeded random helpers for waves and upgrade drafts. Implemented in Prompt 6.
export class Random {
  constructor(seed = 1) {
    this.seed = seed;
  }

  next() {
    return 0;
  }

  range(min, max) {
    return min + (max - min) * this.next();
  }
}
