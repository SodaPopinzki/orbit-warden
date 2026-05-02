// UpgradeDraft: rolls and applies upgrade choices. Implemented in Prompt 5.
export class UpgradeDraft {
  constructor() {
    this.choices = [];
  }

  roll(state) {
    return this.choices;
  }

  apply(choice, state) {}
}
