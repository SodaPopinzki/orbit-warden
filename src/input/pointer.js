// PointerInput: maps mouse/touch direction and primary fire intent. Implemented in Prompt 4.
export class PointerInput {
  constructor(target = window) {
    this.target = target;
    this.position = { x: 0, y: 0 };
  }

  connect() {}
  disconnect() {}
  getState() {
    return this.position;
  }
}
