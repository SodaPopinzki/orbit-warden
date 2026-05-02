// GameState: canonical mutable state snapshot for one run. Implemented in Prompt 3.
export function createGameState() {
  return {
    time: 0,
    level: 1,
    score: 0,
    paused: false,
    gameOver: false,
  };
}
