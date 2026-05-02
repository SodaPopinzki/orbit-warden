// Game: owns initialization, update order, and high-level scene lifecycle. Implemented in Prompt 3.
export class Game {
  constructor() {
    this.running = false;
  }

  start() {}
  pause() {}
  update(dt) {}
}
