import { ACCENT_COLOR, ALERT_COLOR } from '../config.js';

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

export function drawGameOver(root, state) {
  const accuracy = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
  root.innerHTML = `
    <div class="game-over-backdrop">
      <div class="game-over-panel">
        <h1 style="color:${ALERT_COLOR}">GAME OVER</h1>
        <dl>
          <div><dt>Wave</dt><dd>${state.wave}</dd></div>
          <div><dt>Score</dt><dd>${Math.floor(state.score)}</dd></div>
          <div><dt>Time Survived</dt><dd>${formatTime(state.now - state.startedAt)}</dd></div>
          <div><dt>Asteroids Destroyed</dt><dd>${state.kills}</dd></div>
          <div><dt>Accuracy</dt><dd>${accuracy}%</dd></div>
          <div><dt>High Score</dt><dd>${state.highScore}</dd></div>
        </dl>
        <p>PRESS R TO RESTART</p>
      </div>
    </div>
  `;
}

export function drawStageClear(root, state) {
  const stageNumber = (state.currentStage ?? 0) + 1;
  const stats = state.stageClearStats ?? {};
  root.innerHTML = `
    <div class="stage-clear-backdrop">
      <div class="stage-clear-panel">
        <h1 style="color:#${ACCENT_COLOR.toString(16).padStart(6, '0')}">STAGE ${stageNumber} COMPLETE</h1>
        <dl>
          <div><dt>Time</dt><dd>${formatTime(stats.time ?? state.stageTimer ?? 0)}</dd></div>
          <div><dt>Kills</dt><dd>${stats.kills ?? 0}</dd></div>
          <div><dt>XP Earned</dt><dd>${stats.xp ?? 0}</dd></div>
          <div><dt>Gold Earned</dt><dd>${stats.gold ?? 0}</dd></div>
        </dl>
        <p>PRESS SPACE TO CONTINUE</p>
      </div>
    </div>
  `;
}
