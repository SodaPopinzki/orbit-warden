// EventBus: tiny pub/sub bridge between gameplay systems and UI. Implemented in Prompt 3.
export class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(type, handler) {}
  off(type, handler) {}
  emit(type, payload) {}
}
