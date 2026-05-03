import { COMBO_COLOR } from '../config.js';
import { PASSIVE_DEFINITIONS } from '../data/passives.js';

function weaponGlyph(weapon) {
  return `<span class="weapon-icon weapon-${weapon.type}" title="${weapon.label}">${weapon.id.slice(0, 2).toUpperCase()}<small>${weapon.level}</small></span>`;
}

function passiveGlyph(id) {
  const passive = PASSIVE_DEFINITIONS[id];
  const label = passive?.name ?? id;
  return `<span class="passive-icon" title="${label}">${label.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span>`;
}

function formatCountdown(seconds) {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = (safeSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

export function drawHUD(root, state) {
  const hp = Math.max(0, state.ship?.hp ?? 0);
  const maxHp = state.ship?.maxHp ?? state.shipMods.maxHp;
  const hpPercent = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const comboPulse = state.now - state.combo.lastIncrementAt < 0.18 ? ' combo-pulse' : '';
  const xpPercent = Math.max(0, Math.min(100, (state.xp.xp / state.xp.xpToNext) * 100));
  const shield = state.ship?.shieldHp > 0 ? '<div class="hud-shield">SHIELD READY</div>' : '';
  const biome = state.currentBiome;
  const stageLabel = state.endless
    ? 'ENDLESS ORBIT'
    : `STAGE ${(state.currentStage ?? 0) + 1}: ${(biome?.name ?? 'Unknown Biome').toUpperCase()}`;
  const progress = biome?.duration
    ? Math.max(0, Math.min(100, ((biome.duration - (state.stageRemaining ?? 0)) / biome.duration) * 100))
    : 0;

  root.innerHTML = `
    <section class="hud-corner hud-left">
      <div class="hp-shell"><div class="hp-fill" style="width:${hpPercent}%"></div><span>${Math.ceil(hp)}/${maxHp}</span></div>
      <div class="hud-score">SCORE: ${Math.floor(state.score)}</div>
      ${shield}
    </section>
    <section class="hud-top-center">
      <div>${stageLabel}</div>
      <div class="stage-countdown">${state.endless ? 'SURVIVE!' : formatCountdown(state.stageRemaining ?? 0)}</div>
      <div class="stage-track"><div class="stage-fill" style="width:${progress}%"></div></div>
      <div class="hud-combo${comboPulse}" style="color:${COMBO_COLOR}">x${state.combo.value}</div>
    </section>
    <section class="hud-corner hud-right">
      <div>HIGH SCORE</div>
      <strong>${Math.max(state.highScore, state.score)}</strong>
      <div class="hud-shards">LATTICE: ${state.latticeShards ?? 0}</div>
    </section>
    <section class="hud-loadout">
      <div class="hud-weapons">${state.weapons.equipped.map(weaponGlyph).join('')}</div>
      <div class="hud-passives">${state.passives.owned.map(passiveGlyph).join('')}</div>
    </section>
    <section class="hud-xp">
      <span>LV ${state.xp.level}</span>
      <div class="xp-track"><div class="xp-fill" style="width:${xpPercent}%"></div></div>
      <span>${state.xp.xp}/${state.xp.xpToNext}</span>
    </section>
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
