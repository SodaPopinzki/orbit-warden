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

function colorHex(color) {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function bossIntroMarkup(state, boss) {
  if (!boss || state.now > (state.bossIntroUntil ?? 0)) {
    return '';
  }

  const progress = Math.max(0, Math.min(1, (state.now - state.bossIntroStartedAt) / 1.5));
  return `
    <section class="boss-intro" style="--boss-color:${colorHex(boss.def.color)}; --intro-progress:${progress}">
      <div class="boss-intro-band">
        <h1>${boss.name}</h1>
        <p>PHASE 1</p>
      </div>
    </section>
  `;
}

export function bossHpBarMarkup(state, boss) {
  if (!boss?.alive) {
    return '';
  }

  const actual = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
  state.bossHpDisplayed = state.bossHpDisplayed ?? actual;
  state.bossHpDisplayed += (actual - state.bossHpDisplayed) * 0.18;
  const phaseCount = boss.def.phases.length;
  const pips = Array.from({ length: phaseCount }, (_, index) => (
    `<span class="${index < boss.phase ? 'lit' : ''}"></span>`
  )).join('');

  return `
    <section class="boss-hp" style="--boss-color:${colorHex(boss.def.color)}">
      <div class="boss-hp-backdrop">
        <div class="boss-hp-fill" style="width:${state.bossHpDisplayed * 100}%"></div>
        <div class="boss-hp-label">
          <strong>${boss.name}</strong>
          <span>Phase ${boss.phase}</span>
        </div>
        <div class="boss-phase-pips">${pips}</div>
      </div>
    </section>
  `;
}

export function drawBossIntro(root, state, boss) {
  root.insertAdjacentHTML('beforeend', bossIntroMarkup(state, boss));
}

export function drawBossHpBar(root, state, boss) {
  root.insertAdjacentHTML('beforeend', bossHpBarMarkup(state, boss));
}

export function drawRelicChoice(root, relics, onSelect) {
  root.innerHTML = `
    <section class="relic-overlay">
      <h1>CHOOSE A RELIC</h1>
      <div class="relic-cards">
        ${relics.map((relic, index) => `
          <button class="relic-card" data-relic-index="${index}">
            <span>RARE RELIC</span>
            <strong>${relic.name}</strong>
            <p>${relic.description}</p>
            <em>PRESS ${index + 1}</em>
          </button>
        `).join('')}
      </div>
    </section>
  `;

  for (const button of root.querySelectorAll('[data-relic-index]')) {
    button.addEventListener('click', () => {
      onSelect(Number.parseInt(button.dataset.relicIndex, 10));
    });
  }
}

export function drawUltimateChoice(root, ultimates, onSelect) {
  root.innerHTML = `
    <section class="ultimate-overlay">
      <h1>CHOOSE YOUR ULTIMATE</h1>
      <div class="ultimate-cards">
        ${ultimates.map((ultimate, index) => `
          <button class="ultimate-card" data-ultimate-index="${index}">
            <span>ULTIMATE ABILITY</span>
            <strong>${ultimate.name}</strong>
            <p>${ultimate.description}</p>
            <em>PRESS ${index + 1}</em>
          </button>
        `).join('')}
      </div>
    </section>
  `;

  for (const button of root.querySelectorAll('[data-ultimate-index]')) {
    button.addEventListener('click', () => {
      onSelect(Number.parseInt(button.dataset.ultimateIndex, 10));
    });
  }
}
