// Save: persists unlocked upgrades, settings, and best runs. Implemented in Prompt 8.
export class Save {
  constructor(storageKey = 'orbit-warden-save') {
    this.storageKey = storageKey;
  }

  load() {
    return null;
  }

  write(data) {}
}
