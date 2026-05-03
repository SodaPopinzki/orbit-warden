import { SHIP_CLASSES } from '../data/ships.js';

function colorHex(value) {
  return `#${value.toString(16).padStart(6, '0')}`;
}

export function drawTitleScreen(root, ctx) {
  const { selectedIndex, meta, highScore, runBossKills } = ctx;
  const cards = SHIP_CLASSES.map((ship, i) => {
    const unlocked = meta.isShipUnlocked(ship.id, runBossKills);
    const selected = i === selectedIndex;
    const lockedClass = unlocked ? '' : ' locked';
    const selectedClass = selected ? ' selected' : '';
    const unlockHint = unlocked
      ? ''
      : ship.unlock.type === 'gold'
        ? `<div class="ship-lock">Locked · ${ship.unlock.cost}g in Hangar</div>`
        : `<div class="ship-lock">Locked · ${ship.unlock.label}</div>`;
    return `
      <div class="ship-card${selectedClass}${lockedClass}" data-ship-index="${i}" style="--ship-color:${colorHex(ship.color)}">
        <div class="ship-glyph"></div>
        <h3>${ship.name}</h3>
        <div class="ship-role">${ship.role}</div>
        <dl>
          <div><dt>HP</dt><dd>${ship.stats.hp}</dd></div>
          <div><dt>Speed</dt><dd>${ship.stats.speed.toFixed(2)}x</dd></div>
          <div><dt>CD</dt><dd>${ship.stats.cooldown.toFixed(2)}x</dd></div>
        </dl>
        <p class="ship-passive">${ship.passive.label}</p>
        <p class="ship-desc">${ship.description}</p>
        ${unlockHint}
      </div>`;
  }).join('');

  root.innerHTML = `
    <div class="title-overlay">
      <h1 class="title-text">ORBIT WARDEN</h1>
      <p class="title-sub">Asteroids meets Vampire Survivors on a 3D planet</p>
      <div class="ship-select">${cards}</div>
      <div class="title-stats">
        <span>High Score: ${highScore}</span>
        <span>Bosses Defeated: ${meta.data.totalBossKills}</span>
        <span>Total Runs: ${meta.data.totalRuns}</span>
        <span>Gold: ${meta.data.gold}</span>
      </div>
      <div class="title-hint">
        <span>← → select ship</span>
        <span>SPACE start run</span>
        <span>H hangar</span>
        <span>ESC settings</span>
      </div>
    </div>
  `;

  for (const card of root.querySelectorAll('.ship-card')) {
    card.addEventListener('click', () => {
      const idx = Number.parseInt(card.dataset.shipIndex, 10);
      ctx.onSelect?.(idx);
    });
  }
}
