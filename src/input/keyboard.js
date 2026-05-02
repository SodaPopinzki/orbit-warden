// KeyboardInput: maps keyboard state to thrust, turn, dash, pause, and fire actions. Implemented in Prompt 2.
export class KeyboardInput {
  constructor(target = window) {
    this.target = target;
    this.keys = new Set();
  }

  connect() {}
  disconnect() {}
  getState() {
    return {};
  }
}
