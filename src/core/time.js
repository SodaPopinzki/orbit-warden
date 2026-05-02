// Time: fixed-step clamp and frame delta helpers. Implemented in Prompt 3.
export class Time {
  constructor() {
    this.elapsed = 0;
    this.delta = 0;
  }

  tick(dt) {
    this.delta = dt;
    this.elapsed += dt;
  }
}
