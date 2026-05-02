import { COMBO_COLOR, SHIP_HP_BASE } from '../config.js';

function weaponGlyph(weapon) {
  return `<span class="weapon-icon weapon-${weapon.type}" title="${weapon.label}">${weapon.id.slice(0, 2).toUpperCase()}</span>`;
}

export function drawHUD(root, state) {
  const hp = Math.max(0, state.ship?.hp ?? 0);
  const hpPercent = Math.max(0, Math.min(100, (hp / SHIP_HP_BASE) * 100));
  const comboPulse = state.now - state.combo.lastIncrementAt < 0.18 ? ' combo-pulse' : '';

  root.innerHTML = `
    <section class="hud-corner hud-left">
      <div class="hp-shell"><div class="hp-fill" style="width:${hpPercent}%"></div><span>${Math.ceil(hp)}/${SHIP_HP_BASE}</span></div>
      <div class="hud-score">SCORE: ${Math.floor(state.score)}</div>
    </section>
    <section class="hud-top-center">
      <div>SURVIVE!</div>
      <div class="hud-combo${comboPulse}" style="color:${COMBO_COLOR}">x${state.combo.value}</div>
    </section>
    <section class="hud-corner hud-right">
      <div>HIGH SCORE</div>
      <strong>${Math.max(state.highScore, state.score)}</strong>
    </section>
    <section class="hud-weapons">${state.weapons.equipped.map(weaponGlyph).join('')}</section>
    <section class="hud-xp"><div class="xp-fill" style="width:${Math.min(100, state.xp % 100)}%"></div></section>
  `;
}

export class Hud {
  constructor(root) {
    this.root = root;
  }

  update(state) {
    drawHUD(this.root, state);
  }
}
