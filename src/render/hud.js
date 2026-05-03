import { COMBO_COLOR } from '../config.js';
import { PASSIVE_DEFINITIONS } from '../data/passives.js';
import { SKILL_DEFINITIONS } from '../data/skills.js';
import { ULTIMATE_DEFINITIONS } from '../data/ultimates.js';
import { bossHpBarMarkup, bossIntroMarkup } from './screens.js';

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

function skillSlotMarkup(skill, index) {
  const key = ['Q', 'E', 'F', 'G'][index];
  if (!skill) {
    return `<div class="skill-slot empty"><span>${key}</span></div>`;
  }

  const definition = SKILL_DEFINITIONS[skill.id] ?? skill;
  const cooldown = Math.max(0, skill.currentCd ?? 0);
  const cooldownPct = Math.max(0, Math.min(100, (cooldown / skill.cooldown) * 100));
  const initials = definition.name.split(' ').map((part) => part[0]).join('').slice(0, 2);
  return `
    <button class="skill-slot" title="${definition.name}" style="--cd:${cooldownPct}%">
      <strong>${initials}</strong>
      <span>${key}</span>
      ${cooldown > 0 ? `<em>${Math.ceil(cooldown)}</em>` : ''}
    </button>
  `;
}

export function drawHUD(root, state) {
  const hp = Math.max(0, state.ship?.hp ?? 0);
  const maxHp = state.ship?.maxHp ?? state.shipMods.maxHp;
  const hpPercent = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const comboPulse = state.now - state.combo.lastIncrementAt < 0.18 ? ' combo-pulse' : '';
  const xpPercent = Math.max(0, Math.min(100, (state.xp.xp / state.xp.xpToNext) * 100));
  const ultimatePercent = Math.max(0, Math.min(100, state.ultimateCharge ?? 0));
  const ultimate = ULTIMATE_DEFINITIONS[state.ultimates?.equipped];
  const ultimateReady = ultimatePercent >= 100;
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
      <div class="ultimate-ring" style="--ult:${ultimatePercent * 3.6}deg">
        <div class="hp-shell"><div class="hp-fill" style="width:${hpPercent}%"></div><span>${Math.ceil(hp)}/${maxHp}</span></div>
      </div>
      <div class="hud-score">SCORE: ${Math.floor(state.score)}</div>
      ${shield}
      ${ultimate ? `<div class="hud-ultimate-name">${ultimate.name}</div>` : ''}
    </section>
    <section class="hud-top-center">
      <div>${stageLabel}</div>
      <div class="stage-countdown">${state.endless ? 'SURVIVE!' : formatCountdown(state.stageRemaining ?? 0)}</div>
      <div class="stage-track"><div class="stage-fill" style="width:${progress}%"></div></div>
      <div class="hud-shards">LATTICE SHARDS: ${state.latticeShards ?? 0}</div>
      <div class="hud-combo${comboPulse}" style="color:${COMBO_COLOR}">x${state.combo.value}</div>
    </section>
    <section class="hud-corner hud-right">
      <div>HIGH SCORE</div>
      <strong>${Math.max(state.highScore, state.score)}</strong>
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
    <section class="hud-skills">
      ${[0, 1, 2, 3].map((slot) => skillSlotMarkup(state.skills?.equipped?.[slot], slot)).join('')}
    </section>
    ${ultimateReady ? '<section class="ultimate-ready">ULTIMATE READY!</section>' : ''}
    ${state.flags?.ultimateReadyFlashUntil > state.now ? '<section class="ultimate-ready ultimate-fired">ULTIMATE TRIGGERED!</section>' : ''}
    ${bossHpBarMarkup(state, state.activeBoss)}
    ${bossIntroMarkup(state, state.activeBoss)}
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
