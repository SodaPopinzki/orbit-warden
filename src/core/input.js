const BLOCKED_KEYS = new Set([
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
  ' ',
  'w',
  'a',
  's',
  'd',
  'q',
  'e',
  'f',
  'g',
  'p',
  'r',
  'h',
  'l',
  't',
  'v',
  '1',
  '2',
  '3',
  'escape',
]);

export class InputSystem {
  constructor(target = window) {
    this.target = target;
    this.keys = new Set();
    this.pendingKeys = new Set();
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
  }

  attach() {
    this.target.addEventListener('keydown', this.onKeyDown);
    this.target.addEventListener('keyup', this.onKeyUp);
  }

  detach() {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.keys.clear();
    this.pendingKeys.clear();
  }

  normalize(event) {
    return event.key.toLowerCase();
  }

  onKeyDown(event) {
    const key = this.normalize(event);

    if (BLOCKED_KEYS.has(key)) {
      event.preventDefault();
    }

    if (!this.keys.has(key)) {
      this.pendingKeys.add(key);
    }

    this.keys.add(key);
  }

  onKeyUp(event) {
    const key = this.normalize(event);

    if (BLOCKED_KEYS.has(key)) {
      event.preventDefault();
    }

    this.keys.delete(key);
  }

  isDown(key) {
    return this.keys.has(key.toLowerCase());
  }

  wasPressed(key) {
    const normalized = key.toLowerCase();
    const pressed = this.pendingKeys.has(normalized);
    this.pendingKeys.delete(normalized);
    return pressed;
  }
}
