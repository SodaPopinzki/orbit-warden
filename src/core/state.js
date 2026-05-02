export const PHASES = {
  TITLE: 'TITLE',
  PLAY: 'PLAY',
  LEVELUP: 'LEVELUP',
  BOSS: 'BOSS',
  OVER: 'OVER',
  HANGAR: 'HANGAR',
};

export class GameState {
  constructor() {
    this.phase = PHASES.PLAY;
    this.now = 0;
    this.score = 0;
  }
}
