import * as THREE from 'three';
import { BULLET_SPEED, CAMERA_BOOT_FOV, CAMERA_NEAR, CAMERA_RENDER_FAR, ENTITY_CAPS, SHIP_HP_BASE, SHIP_MAX_SPEED } from './config.js';
import { InputSystem } from './core/input.js';
import { startLoop } from './core/gameLoop.js';
import { GameState, PHASES } from './core/state.js';
import { BIOMES } from './data/biomes.js';
import { Pickup } from './entities/pickup.js';
import { Projectile } from './entities/projectile.js';
import { Ship } from './entities/ship.js';
import { drawHUD } from './render/hud.js';
import { ULTIMATES } from './data/ultimates.js';
import { SKILLS } from './data/skills.js';
import { draftRelics } from './data/relics.js';
import { drawGameOver, drawRelicChoice, drawStageClear, drawUltimateChoice } from './render/screens.js';
import { drawUpgradeScreen } from './render/upgradeScreen.js';
import { bulletsVsEnemies, enemyProjectilesVsShip, novaVsEnemies, shipVsEnemies } from './systems/collision.js';
import { BossSystem } from './systems/bosses.js';
import { StageSystem } from './systems/stages.js';
import { UpgradeSystem } from './systems/upgrades.js';
import { XPSystem } from './systems/xp.js';
import { ChaseCamera } from './world/camera.js';
import { Planet } from './world/planet.js';
import { greatCircleStep, headingToTangent, projectToSurface, surfaceTangent, tangentFrame } from './world/sphericalMath.js';
import { Starfield } from './world/starfield.js';
import { audio } from './audio/sfx.js';
import { music } from './audio/music.js';
import { meta } from './systems/meta.js';
import { SHIP_DEFINITIONS } from './data/ships.js';
import { drawTitleScreen } from './render/titleScreen.js';
import { drawHangarScreen } from './render/hangarScreen.js';
import { drawSettingsScreen, loadSettings, saveSettings } from './render/settingsScreen.js';
import './style.css';

const app = document.querySelector('#app');
const hud = document.querySelector('#hud');
const damageFlashEl = document.querySelector('#damage-flash');
const waveModEl = document.querySelector('#wave-modifier');
const fpsEl = document.querySelector('#fps-counter');

let settings = loadSettings();
audio.setMuted(settings.muted);
if (fpsEl) fpsEl.classList.toggle('show', !!settings.showFps);

const SHIP_INDEX_MAX = Object.keys(SHIP_DEFINITIONS).length;

const WAVE_MODIFIERS = [
  { id: 'storm', label: 'ASTEROID STORM', apply: (s) => { s.waveModifierActive = { spawnRateMul: 1.3 }; } },
  { id: 'surge', label: 'SPEED SURGE', apply: (s) => { s.waveModifierActive = { enemySpeedMul: 1.4 }; } },
  { id: 'bounty', label: 'BOUNTY WAVE', apply: (s) => { s.waveModifierActive = { xpMul: 2, goldMul: 2 }; } },
  { id: 'dark', label: 'DARK MATTER', apply: (s) => { s.waveModifierActive = { fogMul: 0.5 }; } },
];

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(BIOMES[0].fogColor, BIOMES[0].fogNear, BIOMES[0].fogFar);

const camera = new THREE.PerspectiveCamera(
  CAMERA_BOOT_FOV,
  window.innerWidth / window.innerHeight,
  CAMERA_NEAR,
  CAMERA_RENDER_FAR,
);
camera.position.set(0, 120, 200);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0x9bd8ff, 0x11224a, 2.1);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 2.8);
sunLight.position.set(120, 80, 160);
scene.add(sunLight);

const state = new GameState();
const input = new InputSystem();
const planet = new Planet(scene);
const starfield = new Starfield(scene);
const ship = new Ship(scene, planet);
const chaseCamera = new ChaseCamera(camera, ship);
const stageSystem = new StageSystem();
const bossSystem = new BossSystem(scene, planet);
const depthPassTestMode = new URLSearchParams(window.location.search).has('depth');
state.init(scene, planet, ship);
state.bosses = bossSystem;
stageSystem.start(state, {
  scene,
  planet,
  ambientLight: hemiLight,
  sunLight,
});
let levelUpOpen = false;
let relicOpen = false;
let ultimateOpen = false;
let titleOpen = false;
let hangarOpen = false;
let settingsOpen = false;
let titleShipIndex = 0;

state.phase = depthPassTestMode ? PHASES.PLAY : PHASES.TITLE;
state.startedAt = 0;

input.attach();

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', resize);

function disposeActors(collection) {
  for (const actor of collection) {
    if (typeof actor.dispose === 'function') {
      actor.dispose();
    }
  }
}

function pruneActors(collection) {
  const alive = [];
  for (const actor of collection) {
    if (actor.alive) {
      alive.push(actor);
    } else if (typeof actor.dispose === 'function') {
      actor.dispose();
    }
  }

  return alive;
}

function xpForEnemy(enemy) {
  if (enemy.isElite) {
    return null;
  }

  if (enemy.sizeTier === 'small') {
    return { type: 'xp_small', value: 1 };
  }

  if (enemy.sizeTier === 'medium') {
    return { type: 'xp_medium', value: 2 };
  }

  return { type: 'xp_large', value: 3 };
}

function dropPickup(type, value, position) {
  state.pickups.push(new Pickup(scene, planet, position, type, value));
}

function handleEnemyDeath(enemy) {
  state.score += (enemy.def.scoreValue ?? 20) * state.combo.value;
  state.combo.value = Math.min(state.combo.value + 1, state.combo.max);
  state.combo.timer = 0;
  state.combo.lastIncrementAt = state.now;
  state.kills += 1;
  if (enemy.isElite) {
    audio.eliteKill();
    state.shake.add(6, 0.25);
  } else {
    audio.kill();
    const tier = enemy.sizeTier ?? 'large';
    const mag = tier === 'small' ? 2 : tier === 'medium' ? 3 : 4;
    state.shake.add(mag, tier === 'small' ? 0.08 : 0.14);
  }
  if (state.flags.chronoShard) {
    state.killsForChrono = (state.killsForChrono ?? 0) + 1;
    if (state.killsForChrono >= 20) {
      state.killsForChrono = 0;
      state.flags.timeDilationUntil = state.now + 2;
      state.timeScale = 0.35;
    }
  }

  const xp = xpForEnemy(enemy);
  if (xp) {
    dropPickup(xp.type, xp.value, enemy.position);
  }

  if (enemy.isElite) {
    dropPickup('xp_medium', 2, enemy.position);
    for (let i = 0; i < 5; i += 1) {
      dropPickup('xp_small', 1, enemy.position);
    }
    if (state.random.next() < 0.25) {
      dropPickup('lattice_shard', 1, enemy.position);
    }
  }

  state.effects.spawn(enemy.position, 8 + Math.floor(state.random.next() * 11), {
    color: enemy.def.color,
    life: 0.55,
    speed: 9,
    size: 1.2,
  });

  state.enemies.push(...enemy.split(() => state.random.next()));
  enemy.spawnDeathTrigger(state);
}

function spawnEchoNova(position) {
  const nova = new Projectile(
    state.scene,
    state.planet,
    position,
    ship.heading,
    'nova',
    8,
    {
      isNova: true,
      maxRadius: 8,
      lifetime: 0.45,
      speed: 0,
      pierce: 99,
    },
  );
  state.projectiles.push(nova);
}

function headingFromDirection(position, direction) {
  const center = planet.getCenter();
  const frame = tangentFrame(position, center);
  const tangent = surfaceTangent(position, direction, center);
  return Math.atan2(tangent.dot(frame.right), tangent.dot(frame.forward));
}

function outgoingDamage(amount, enemy) {
  let damage = amount;
  if (state.flags.lastLight && ship.hp / ship.maxHp < 0.25) {
    damage *= 2;
  }
  if (enemy === state.activeBoss) {
    damage *= state.shipMods.bossDamageMul ?? 1;
  }
  return damage;
}

function chargeUltimate(amount) {
  state.ultimateCharge = Math.min(100, (state.ultimateCharge ?? 0) + amount * (state.ultimateChargeMul ?? 1));
}

function spawnNova(position, radius, damage = 0, color = 0x70ff8f, lifetime = 0.5) {
  const actualRadius = radius * (state.shipMods.aoeRadiusMul ?? 1);
  const nova = new Projectile(
    state.scene,
    state.planet,
    position,
    ship.heading,
    'nova',
    damage,
    {
      isNova: true,
      maxRadius: actualRadius,
      lifetime,
      speed: 0,
      pierce: 99,
      color,
    },
  );
  state.projectiles.push(nova);
  return nova;
}

function nearestTarget(position, excluded = new Set()) {
  const targets = state.activeBoss?.alive ? [...state.enemies, state.activeBoss] : state.enemies;
  let best = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const enemy of targets) {
    if (!enemy.alive || excluded.has(enemy)) {
      continue;
    }
    const distance = enemy.position.distanceTo(position);
    if (distance < bestDistance) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

function spawnShot(position, heading, options = {}) {
  if (state.projectiles.length >= ENTITY_CAPS.projectiles) {
    return null;
  }
  const target = options.homingTarget ?? (options.homing ? nearestTarget(position) : null);
  const projectile = new Projectile(
    state.scene,
    state.planet,
    position,
    heading,
    options.type ?? 'cannon',
    options.damage ?? 1,
    {
      damage: options.damage,
      radius: options.radius,
      speed: options.speed ?? BULLET_SPEED,
      lifetime: options.lifetime,
      pierce: options.pierce,
      color: options.color,
      homingTarget: target,
      turnRate: options.turnRate ?? 0,
      onHit: options.onHit,
      onExpire: options.onExpire,
    },
  );
  state.projectiles.push(projectile);
  return projectile;
}

function spawnFragments(position, count, damage, color = 0xffcc55, homing = true) {
  const excluded = new Set();
  for (let i = 0; i < count; i += 1) {
    const target = homing ? nearestTarget(position, excluded) : null;
    if (target) {
      excluded.add(target);
    }
    spawnShot(position, ship.heading + (i / count) * Math.PI * 2, {
      type: 'frag',
      damage,
      radius: 0.32,
      speed: 48,
      lifetime: 1.8,
      homingTarget: target,
      turnRate: homing ? 5.5 : 0,
      color,
    });
  }
}

function spawnSingularity(position, options = {}) {
  state.activeEffects.push({
    type: 'singularity',
    position: projectToSurface(position.clone(), planet.getCenter(), planet.getRadius() + 1),
    elapsed: 0,
    duration: (options.duration ?? 2) * (state.flags.singularityLens ? 1.15 : 1),
    radius: (options.radius ?? 28) * (state.shipMods.aoeRadiusMul ?? 1),
    damage: options.damage ?? 80,
    detonate: options.detonate ?? true,
    color: options.color ?? 0x6b3cff,
    detonated: false,
  });
}

function spawnSkyBeam(options = {}) {
  state.activeEffects.push({
    type: 'sky_beam',
    elapsed: 0,
    duration: options.duration ?? 2,
    radius: (options.radius ?? 10) * (state.shipMods.aoeRadiusMul ?? 1),
    damage: options.damage ?? 90,
    mediumOnly: options.mediumOnly ?? false,
    color: options.color ?? 0xfff2a8,
    heading: state.random.range(0, Math.PI * 2),
  });
}

function spawnMeteor() {
  const position = greatCircleStep(
    ship.position,
    state.random.range(0, Math.PI * 2),
    state.random.range(8, 48),
    planet.getRadius() + 0.5,
    planet.getCenter(),
  );
  spawnNova(position, 9, 95, 0xff8b3d, 0.35);
  state.effects?.spawn(position, 18, { color: 0xff8b3d, life: 0.45, speed: 18, size: 1.2 });
}

function spawnGhost(position, duration) {
  state.ghostDecoy = {
    active: true,
    position: position.clone(),
    until: state.now + duration,
  };
  state.effects?.spawn(position, 36, { color: 0xd8c6ff, life: duration, speed: 2, size: 1.1 });
}

function updateActiveEffects(dt) {
  if (state.ghostDecoy?.active && state.now > state.ghostDecoy.until) {
    state.ghostDecoy.active = false;
  }

  if (state.flags.gravityCrownUntil > state.now) {
    for (const pickup of state.pickups) {
      pickup.attracted = true;
    }
  }

  if (state.flags.voidWakeUntil > state.now) {
    state.voidWakeTimer = (state.voidWakeTimer ?? 0) - dt;
    if (state.voidWakeTimer <= 0) {
      state.voidWakeTimer = 0.22;
      spawnNova(ship.position, 5, 18, 0x6b3cff, 0.35);
    }
  }

  const survivors = [];
  for (const effect of state.activeEffects) {
    effect.elapsed += dt;

    if (effect.type === 'singularity') {
      for (const enemy of state.activeBoss?.alive ? [...state.enemies, state.activeBoss] : state.enemies) {
        if (!enemy.alive) {
          continue;
        }
        const distance = enemy.position.distanceTo(effect.position);
        if (distance <= effect.radius) {
          enemy.position.lerp(effect.position, Math.min(0.06 + dt * 0.65, 0.32));
          enemy.stunnedUntil = Math.max(enemy.stunnedUntil ?? 0, state.now + 0.08);
        }
      }
      state.effects?.spawn(effect.position, 2, { color: effect.color, life: 0.2, speed: 4, size: 1.2 });
      if (effect.elapsed >= effect.duration && !effect.detonated) {
        effect.detonated = true;
        spawnNova(effect.position, effect.radius, effect.damage, effect.color, 0.6);
      }
    }

    if (effect.type === 'sky_beam') {
      effect.heading += dt * Math.PI * 1.8;
      const origin = ship.position;
      const direction = headingToTangent(origin, effect.heading, planet.getCenter());
      const spot = projectToSurface(
        origin.clone().addScaledVector(direction, 28),
        planet.getCenter(),
        planet.getRadius() + 0.6,
      );
      state.effects?.spawn(spot, 4, { color: effect.color, life: 0.18, speed: 7, size: 1.5 });
      for (const enemy of state.enemies) {
        if (!enemy.alive || enemy.position.distanceTo(spot) > effect.radius + enemy.getRadius()) {
          continue;
        }
        if (effect.mediumOnly && enemy.sizeTier === 'large') {
          continue;
        }
        if (enemy.takeDamage(effect.damage * dt * 4)) {
          handleEnemyDeath(enemy);
        }
      }
    }

    if (effect.elapsed < effect.duration) {
      survivors.push(effect);
    }
  }
  state.activeEffects = survivors;
}

state.actions = {
  killEnemy: handleEnemyDeath,
  spawnFragments,
  spawnGhost,
  spawnMeteor,
  spawnNova,
  spawnShot,
  spawnSingularity,
  spawnSkyBeam,
};

function applyProjectileHits(hits) {
  for (const { projectile, enemy } of hits) {
    state.shotsHit += 1;
    const damage = outgoingDamage(projectile.damage, enemy);
    if (enemy === state.activeBoss) {
      chargeUltimate(Math.min(enemy.hp, damage) * 0.1);
    }
    if (enemy.takeDamage(damage)) {
      if (enemy === state.activeBoss) {
        continue;
      }
      handleEnemyDeath(enemy);
    }

    if (projectile.onHit && !projectile.hasTriggered) {
      projectile.hasTriggered = true;
      projectile.onHit(projectile, enemy);
    }
  }
}

function handleShipDamage() {
  const hits = shipVsEnemies(ship, state.enemies, state.now);
  if (hits.length === 0) {
    return;
  }

  if (state.flags.shipMassDamage) {
    for (const enemy of hits) {
      if (enemy.takeDamage(24)) {
        handleEnemyDeath(enemy);
      }
    }
  }

  const damage = hits.reduce((total, enemy) => total + (enemy.damage ?? enemy.def.dmg ?? 0), 0);
  if (ship.takeDamage(damage, state.now)) {
    audio.shipHit();
    state.shake.add(10, 0.3);
    if (!settings.reduceFlashes) state.damageFlash = 0.22;
    state.effects.spawn(ship.position, 14, {
      color: 0xff4d6d,
      life: 0.35,
      speed: 8,
      size: 1.1,
    });
  }
}

function handleEnemyProjectileDamage() {
  const hits = enemyProjectilesVsShip(state.projectiles, ship, state.now);
  for (const projectile of hits) {
    if (ship.takeDamage(projectile.damage, state.now)) {
      audio.shipHit();
      state.shake.add(8, 0.25);
      if (!settings.reduceFlashes) state.damageFlash = Math.max(state.damageFlash, 0.18);
      state.effects.spawn(ship.position, 8, {
        color: 0xff4d6d,
        life: 0.3,
        speed: 7,
        size: 0.9,
      });
    }
  }
}

function resetProgression() {
  state.xp = new XPSystem();
  state.xpPickupRadius = 4;
  state.upgrades = new UpgradeSystem();
  state.evolutions = new state.evolutions.constructor();
  state.skills = new state.skills.constructor();
  state.ultimates = new state.ultimates.constructor();
  state.passives = { owned: [] };
  state.flags = {
    dashAvailable: false,
    homingBullets: false,
    overdrive: false,
    shieldOnWaveStart: false,
    shipMassDamage: false,
    warpCoil: false,
    echoCrystal: false,
  };
  state.shipMods = {
    maxSpeed: SHIP_MAX_SPEED,
    maxHp: SHIP_HP_BASE,
    bulletSpeed: BULLET_SPEED,
    bulletDamage: 1,
    cooldownMul: 1,
    cooldownBurstUntil: 0,
    beamPierce: 0,
    cascadeBonus: 1,
    evolutionDamageMul: 1,
    singularityMul: 1,
    aoeRadiusMul: 1,
    bossDamageMul: 1,
  };
  state.activeEffects = [];
  state.maxWeapons = 6;
  state.ultimateCharge = 0;
  state.ultimateDraft = [];
  state.ultimateSelectionOffered = false;
  state.ultimateChargeMul = 1;
  state.timeScale = 1;
  state.killsForChrono = 0;
  state.goldDropMul = 1;
  state.ghostDecoy = null;
  state.nextWaveShieldAt = 60;
  state.nextOverdriveAt = 8;
  state.lastForwardTapAt = -Infinity;
  state.dashCdUntil = 0;
  state.dashBoostUntil = 0;
  state.shieldOnWaveStart = false;
  ship.maxHp = SHIP_HP_BASE;
  ship.shieldHp = 0;
}

function selectUpgrade(index) {
  if (state.phase !== PHASES.LEVELUP) {
    return;
  }

  const card = state.upgrades.cards[index];
  if (!card) {
    return;
  }

  state.upgrades.apply(card, state);
  state.xp.pendingLevelUp = false;
  state.phase = PHASES.PLAY;
  levelUpOpen = false;
  drawHUD(hud, state);
}

function openLevelUpDraft() {
  state.upgrades.cards = state.upgrades.generateCards(state);
  if (state.upgrades.cards.length === 0) {
    state.xp.pendingLevelUp = false;
    return;
  }

  audio.levelUp();
  state.phase = PHASES.LEVELUP;
  levelUpOpen = true;
  drawUpgradeScreen(hud, state.upgrades.cards, selectUpgrade);
}

function selectUltimate(index) {
  if (state.phase !== PHASES.ULTIMATE) {
    return;
  }

  const ultimate = state.ultimateDraft[index];
  if (!ultimate) {
    return;
  }

  state.ultimates.equip(ultimate.id);
  state.ultimateDraft = [];
  state.ultimateSelectionOffered = true;
  ultimateOpen = false;
  openLevelUpDraft();
}

function openUltimateDraft() {
  const available = [...ULTIMATES];
  const picked = [];
  while (picked.length < 3 && available.length > 0) {
    const index = Math.floor((state.random?.next?.() ?? Math.random()) * available.length);
    picked.push(...available.splice(index, 1));
  }

  state.ultimateDraft = picked;
  state.phase = PHASES.ULTIMATE;
  ultimateOpen = true;
  drawUltimateChoice(hud, picked, selectUltimate);
}

function updateRunTimers() {
  while (state.now >= state.nextWaveShieldAt) {
    state.wave += 1;
    if (state.flags.shieldOnWaveStart) {
      ship.shieldHp = 1;
    }
    state.nextWaveShieldAt += 60;
  }

  if (state.flags.overdrive && state.now >= state.nextOverdriveAt) {
    state.shipMods.cooldownBurstUntil = state.now + 1.5;
    state.nextOverdriveAt = state.now + 8;
  }
}

function updateDashInput() {
  if (!input.wasPressed('w')) {
    return;
  }

  if (
    state.flags.dashAvailable
    && state.now - state.lastForwardTapAt <= 0.25
    && state.now >= state.dashCdUntil
  ) {
    if (ship.velocity.lengthSq() <= Number.EPSILON) {
      ship.velocity.copy(ship.forward).multiplyScalar(state.shipMods.maxSpeed);
    }
    ship.velocity.multiplyScalar(4);
    ship.invulnerableUntil = Math.max(ship.invulnerableUntil, state.now + 0.5);
    state.dashBoostUntil = state.now + 0.5;
    state.dashCdUntil = state.now + 4;
  }

  state.lastForwardTapAt = state.now;
}

function saveHighScore() {
  if (state.score > state.highScore) {
    state.highScore = Math.floor(state.score);
    localStorage.setItem('orbitWarden:hs', String(state.highScore));
  }
}

function handleLives() {
  if (ship.alive) {
    return;
  }

  if (state.flags.phoenixEngine && !state.flags.phoenixUsed) {
    state.flags.phoenixUsed = true;
    ship.alive = true;
    ship.hp = ship.maxHp * 0.5;
    ship.invulnerableUntil = Math.max(ship.invulnerableUntil, state.now + 2);
    ship.mesh.visible = true;
    state.effects?.spawn(ship.position, 70, { color: 0xff8b3d, life: 0.8, speed: 20, size: 1.7 });
    return;
  }

  if (state.flags.voidHeart && !state.flags.voidHeartUsed) {
    state.flags.voidHeartUsed = true;
    ship.alive = true;
    ship.hp = 1;
    ship.invulnerableUntil = Math.max(ship.invulnerableUntil, state.now + 1.2);
    ship.mesh.visible = true;
    spawnNova(ship.position, 80, 999, 0x9b59b6, 0.8);
    state.effects?.spawn(ship.position, 90, { color: 0x9b59b6, life: 0.85, speed: 22, size: 1.7 });
    return;
  }

  state.lives -= 1;
  audio.shipDeath();
  state.shake.add(25, 0.6);
  state.timeScale = 0.25;
  state.timeScaleTarget = 1;
  state.timeScaleTimer = 0.4;
  if (!settings.reduceFlashes) state.damageFlash = 0.4;
  if (state.lives <= 0) {
    state.phase = PHASES.OVER;
    saveHighScore();
    music.stop();
    music.setBossLayer(false);
    audio.gameOver();
    const earnedGold = Math.floor(state.score / 50)
      + Math.max(0, (stageSystem.currentStage ?? 0)) * 50
      + state.runBossKills * 100
      + (state.gold ?? 0);
    meta.addGold(earnedGold);
    state.runEndGold = earnedGold;
    drawGameOver(hud, state);
    return;
  }

  ship.respawn(state.spawnPosition, state.now);
}

function resetGame() {
  disposeActors(state.enemies);
  disposeActors(state.projectiles);
  disposeActors(state.pickups);
  disposeActors(state.hazards);
  state.phase = PHASES.PLAY;
  state.now = 0;
  state.startedAt = 0;
  state.score = 0;
  resetProgression();
  state.enemies = [];
  state.projectiles = [];
  state.pickups = [];
  state.hazards = [];
  state.combo = { value: 1, timer: 0, lastIncrementAt: 0, max: 10 };
  state.shotsFired = 0;
  state.shotsHit = 0;
  state.kills = 0;
  state.lives = 3;
  state.wave = 1;
  state.gold = 0;
  state.latticeShards = 0;
  state.endless = false;
  state.stageClearStats = null;
  state.pendingRelics = [];
  state.relics.owned = [];
  state.runBossKills = 0;
  state.damageFlash = 0;
  state.timeScale = 1;
  state.timeScaleTarget = 1;
  state.timeScaleTimer = 0;
  state.waveModifier = null;
  state.waveModifierActive = null;
  state.lastWaveModifierAt = -Infinity;
  state.shake.clear();
  bossSystem.reset(state);
  state.director.spawnTimer = 0;
  state.director.eliteTimer = 90;
  state.weapons = new state.weapons.constructor();
  const shipDef = SHIP_DEFINITIONS[state.shipClass] ?? SHIP_DEFINITIONS.drifter;
  state.weapons.add(shipDef.startingWeapon ?? 'auto_cannon', state);
  ship.shipClass = shipDef.id;
  ship.maxHp = shipDef.stats.hp;
  ship.hp = shipDef.stats.hp;
  state.shipMods.maxHp = shipDef.stats.hp;
  state.shipMods.maxSpeed = SHIP_MAX_SPEED * (shipDef.stats.speed ?? 1);
  state.shipMods.cooldownMul = shipDef.stats.cooldown ?? 1;
  if (ship.mesh?.material) ship.mesh.material.color.setHex(shipDef.color);
  if (shipDef.id === 'drifter') state.xpPickupRadius *= 1.1;
  if (shipDef.id === 'gunship') {
    state.shipMods.bulletDamage *= 1.15;
    state.shipMods.cooldownMul *= 0.9;
  }
  if (shipDef.id === 'phantom') state.flags.phasePassive = true;
  if (shipDef.id === 'bulwark') state.flags.shipMassDamage = true;
  if (shipDef.id === 'stargazer') state.maxWeapons += 1;
  meta.applyToRun(state);
  meta.recordRun();
  stageSystem.start(state, {
    scene,
    planet,
    ambientLight: hemiLight,
    sunLight,
  });
  music.setBiome(state.currentBiome?.id);
  ship.heading = 0;
  ship.respawn(state.spawnPosition, state.now);
  state.highScore = Number.parseInt(localStorage.getItem('orbitWarden:hs') ?? '0', 10) || 0;
  if (depthPassTestMode) {
    grantDepthPassTestLoadout(0);
  }
  if (damageFlashEl) damageFlashEl.style.background = 'rgba(255, 77, 109, 0)';
  drawHUD(hud, state);
}

function grantDepthPassTestLoadout(skillPage = 0) {
  const auto = state.weapons.equipped.find((weapon) => weapon.id === 'auto_cannon');
  if (auto) {
    while ((state.weapons.equipped.find((weapon) => weapon.id === 'auto_cannon')?.level ?? 1) < 8) {
      state.weapons.levelUp('auto_cannon');
    }
  }
  if (!state.passives.owned.includes('kinetic_core')) {
    state.passives.owned.push('kinetic_core');
  }
  state.latticeShards = Math.max(state.latticeShards ?? 0, 1);
  state.ultimateCharge = 100;
  if (!state.ultimates.equipped) {
    state.ultimates.equip('singularity');
  }
  state.skills.equipped = [];
  for (const skill of SKILLS.slice(skillPage * 4, skillPage * 4 + 4)) {
    state.skills.add(skill.id, state);
  }
}

if (depthPassTestMode) {
  grantDepthPassTestLoadout(0);
  drawHUD(hud, state);
} else {
  openTitle();
}

function selectRelic(index) {
  if (state.phase !== PHASES.RELIC) {
    return;
  }

  const relic = state.pendingRelics[index];
  if (!relic) {
    return;
  }

  audio.relicGet();
  state.relics.add(relic.id, state);
  state.pendingRelics = [];
  state.phase = PHASES.PLAY;
  relicOpen = false;
  drawHUD(hud, state);
}

function rollWaveModifier() {
  if (state.now - state.lastWaveModifierAt < 55) return;
  if ((stageSystem.currentStage ?? 0) < 1) return;
  if (Math.random() > 0.3) {
    state.lastWaveModifierAt = state.now;
    return;
  }
  const modifier = WAVE_MODIFIERS[Math.floor(Math.random() * WAVE_MODIFIERS.length)];
  state.waveModifier = modifier;
  state.waveModifierShownUntil = state.now + 2;
  state.lastWaveModifierAt = state.now;
  modifier.apply(state);
  if (waveModEl) {
    waveModEl.textContent = modifier.label;
    waveModEl.classList.add('show');
  }
  audio.waveModifier();
}

function clearWaveModifier() {
  if (state.waveModifier && state.now > state.waveModifierShownUntil) {
    state.waveModifier = null;
    state.waveModifierActive = null;
    if (waveModEl) waveModEl.classList.remove('show');
  }
}

function openTitle() {
  state.phase = PHASES.TITLE;
  titleOpen = true;
  drawTitleScreen(hud, {
    selectedIndex: titleShipIndex,
    meta,
    highScore: state.highScore,
    runBossKills: 0,
    onSelect: (idx) => {
      const ship = SHIP_DEFINITIONS[Object.keys(SHIP_DEFINITIONS)[idx]] ?? null;
      if (!ship) return;
      titleShipIndex = idx;
      if (!meta.isShipUnlocked(ship.id, 0)) {
        audio.ui();
        openTitle();
        return;
      }
      audio.uiSelect();
      startNewRun(ship.id);
    },
  });
}

function openHangar() {
  state.phase = PHASES.HANGAR;
  hangarOpen = true;
  drawHangarScreen(hud, {
    meta,
    onPurchase: (id) => {
      if (meta.purchase(id)) {
        audio.uiSelect();
      } else {
        audio.ui();
      }
      openHangar();
    },
  });
}

function openSettings() {
  state.phase = PHASES.SETTINGS;
  settingsOpen = true;
  drawSettingsScreen(hud, {
    settings,
    onChange: (id, value) => {
      settings = { ...settings, [id]: value };
      saveSettings(settings);
      if (id === 'muted') audio.setMuted(value);
      if (id === 'reduceShake') state.shake.refreshSettings();
      if (id === 'showFps' && fpsEl) fpsEl.classList.toggle('show', !!value);
    },
  });
}

function startNewRun(shipClassId) {
  state.shipClass = shipClassId;
  resetGame();
  audio.resume();
}

function update(dt) {
  if (state.phase === PHASES.TITLE) {
    if (!titleOpen) openTitle();
    if (input.wasPressed('arrowleft') || input.wasPressed('a')) {
      titleShipIndex = (titleShipIndex + SHIP_INDEX_MAX - 1) % SHIP_INDEX_MAX;
      audio.ui();
      titleOpen = false;
      openTitle();
    } else if (input.wasPressed('arrowright') || input.wasPressed('d')) {
      titleShipIndex = (titleShipIndex + 1) % SHIP_INDEX_MAX;
      audio.ui();
      titleOpen = false;
      openTitle();
    } else if (input.wasPressed(' ')) {
      const ids = Object.keys(SHIP_DEFINITIONS);
      const ship = SHIP_DEFINITIONS[ids[titleShipIndex]];
      if (ship && meta.isShipUnlocked(ship.id, 0)) {
        audio.uiSelect();
        startNewRun(ship.id);
      } else {
        audio.ui();
      }
    } else if (input.wasPressed('h')) {
      audio.uiSelect();
      hud.innerHTML = '';
      titleOpen = false;
      openHangar();
    } else if (input.wasPressed('escape')) {
      audio.uiSelect();
      hud.innerHTML = '';
      titleOpen = false;
      openSettings();
    }
    planet.update(dt * 0.5);
    chaseCamera.update(dt, state);
    return;
  }

  if (state.phase === PHASES.HANGAR) {
    if (!hangarOpen) openHangar();
    for (let i = 1; i <= 9; i += 1) {
      if (input.wasPressed(String(i))) {
        const ids = Object.keys({}.constructor === Object.constructor ? {} : {});
        // numeric key purchase
        const allIds = Array.from(hud.querySelectorAll('.hangar-card')).map((el) => el.dataset.hangarId);
        const id = allIds[i - 1];
        if (id) {
          if (meta.purchase(id)) audio.uiSelect();
          else audio.ui();
          openHangar();
        }
        break;
      }
    }
    if (input.wasPressed('escape') || input.wasPressed('h')) {
      audio.uiSelect();
      hud.innerHTML = '';
      hangarOpen = false;
      openTitle();
    }
    planet.update(dt * 0.5);
    chaseCamera.update(dt, state);
    return;
  }

  if (state.phase === PHASES.SETTINGS) {
    if (!settingsOpen) openSettings();
    if (input.wasPressed('escape')) {
      audio.uiSelect();
      hud.innerHTML = '';
      settingsOpen = false;
      openTitle();
    }
    planet.update(dt * 0.5);
    chaseCamera.update(dt, state);
    return;
  }

  if (state.phase === PHASES.OVER) {
    if (input.wasPressed('r')) {
      resetGame();
      return;
    }
    if (input.wasPressed('t') || input.wasPressed('escape')) {
      hud.innerHTML = '';
      openTitle();
      return;
    }
  } else if (input.wasPressed('r') && state.phase === PHASES.OVER) {
    resetGame();
    return;
  }

  if (state.phase === PHASES.LEVELUP) {
    if (!levelUpOpen) {
      drawUpgradeScreen(hud, state.upgrades.cards, selectUpgrade);
      levelUpOpen = true;
    }
    if (input.wasPressed('1')) {
      selectUpgrade(0);
    } else if (input.wasPressed('2')) {
      selectUpgrade(1);
    } else if (input.wasPressed('3')) {
      selectUpgrade(2);
    }
    return;
  }

  if (state.phase === PHASES.RELIC) {
    if (!relicOpen) {
      drawRelicChoice(hud, state.pendingRelics, selectRelic);
      relicOpen = true;
    }
    if (input.wasPressed('1')) {
      selectRelic(0);
    } else if (input.wasPressed('2')) {
      selectRelic(1);
    } else if (input.wasPressed('3')) {
      selectRelic(2);
    }
    return;
  }

  if (state.phase === PHASES.ULTIMATE) {
    if (!ultimateOpen) {
      drawUltimateChoice(hud, state.ultimateDraft, selectUltimate);
      ultimateOpen = true;
    }
    if (input.wasPressed('1')) {
      selectUltimate(0);
    } else if (input.wasPressed('2')) {
      selectUltimate(1);
    } else if (input.wasPressed('3')) {
      selectUltimate(2);
    }
    return;
  }

  input.wasPressed('1');
  input.wasPressed('2');
  input.wasPressed('3');

  state.now += dt;
  state.skills.update(dt, state);

  if (state.timeScaleTimer > 0) {
    state.timeScaleTimer = Math.max(0, state.timeScaleTimer - dt);
  }
  if (state.flags.timeDilationUntil > state.now) {
    state.timeScale = Math.min(state.timeScale ?? 1, 0.4);
  } else if (state.timeScaleTimer <= 0) {
    state.timeScale += ((state.timeScaleTarget ?? 1) - (state.timeScale ?? 1)) * Math.min(1, dt * 3);
  }

  if (state.damageFlash > 0) {
    state.damageFlash = Math.max(0, state.damageFlash - dt * 0.8);
    if (damageFlashEl) damageFlashEl.style.background = `rgba(255, 77, 109, ${state.damageFlash.toFixed(3)})`;
  } else if (damageFlashEl && damageFlashEl.style.background !== 'rgba(255, 77, 109, 0)') {
    damageFlashEl.style.background = 'rgba(255, 77, 109, 0)';
  }

  rollWaveModifier();
  clearWaveModifier();

  if (state.currentBiome?.id) music.setBiome(state.currentBiome.id);
  music.setBossLayer(state.phase === PHASES.BOSS && state.activeBoss?.alive);
  music.update(dt, state);

  if (state.flags.thrustBoostUntil <= state.now) {
    ship.thrustMul = 1;
  }
  if (state.flags.phaseShiftUntil <= state.now && ship.mesh.material.opacity < 1) {
    ship.mesh.material.opacity = 1;
  }
  dt *= state.timeScale ?? 1;
  planet.update(dt);
  state.combo.timer += dt;
  if (state.combo.timer > 2.2) {
    state.combo.value = 1;
  }

  if (state.phase === PHASES.OVER) {
    state.effects.update(dt);
    chaseCamera.update(dt, state);
    return;
  }

  if (state.stagePhase === 'CLEAR' && input.wasPressed(' ')) {
    stageSystem.advanceBiome(state);
  }
  if ((state.phase === PHASES.PLAY || state.phase === PHASES.BOSS) && input.wasPressed(' ')) {
    if ((state.ultimateCharge ?? 0) >= 100) {
      audio.ultimate();
    }
    state.ultimates.activate(state);
  }
  if (input.wasPressed('q')) {
    state.skills.activate(0, state);
  }
  if (input.wasPressed('e')) {
    state.skills.activate(1, state);
  }
  if (input.wasPressed('f')) {
    state.skills.activate(2, state);
  }
  if (input.wasPressed('g')) {
    state.skills.activate(3, state);
  }
  if (input.wasPressed('h')) {
    state.latticeShards += 1;
  }
  if (depthPassTestMode && input.wasPressed('t')) {
    state.depthSkillPage = ((state.depthSkillPage ?? 0) + 1) % 2;
    grantDepthPassTestLoadout(state.depthSkillPage);
  }
  if (depthPassTestMode && input.wasPressed('l')) {
    state.xp.pendingLevelUp = true;
  }
  if (depthPassTestMode && input.wasPressed('v')) {
    state.pendingRelics = draftRelics(state, 3);
    state.phase = PHASES.RELIC;
    relicOpen = false;
  }
  stageSystem.update(dt, state);
  bossSystem.update(dt, state);

  if (state.stagePhase === 'CLEAR') {
    state.effects.update(dt);
    chaseCamera.update(dt, state);
    drawStageClear(hud, state);
    return;
  }

  updateRunTimers();
  updateDashInput();
  ship.update(dt, input, state.now, planet, {
    ...state.shipMods,
    dashBoostUntil: state.dashBoostUntil,
    thrustMul: ship.thrustMul ?? 1,
  });
  state.director.update(dt, state);
  for (const enemy of state.enemies) {
    enemy.update(dt, state);
  }
  state.weapons.update(dt, ship, state);
  updateActiveEffects(dt);
  for (const projectile of state.projectiles) {
    projectile.update(dt, planet);
    if (state.flags.cometTooth && projectile.alive && projectile.faction !== 'enemy' && !projectile.isNova) {
      projectile.trailTimer = (projectile.trailTimer ?? 0) - dt;
      if (projectile.trailTimer <= 0) {
        projectile.trailTimer = 0.16;
        spawnNova(projectile.position, 2.2, 3, 0xffcc55, 0.4);
      }
    }
  }
  for (const hazard of state.hazards) {
    hazard.update(dt, ship, state.now);
  }

  const targets = state.activeBoss?.alive ? [...state.enemies, state.activeBoss] : state.enemies;
  applyProjectileHits(bulletsVsEnemies(state.projectiles, targets));
  applyProjectileHits(novaVsEnemies(state.projectiles, targets));
  handleEnemyProjectileDamage();
  handleShipDamage();
  handleLives();

  for (const pickup of state.pickups) {
    const magnetRadius = (state.flags.magneticRosary || state.flags.gravityCrownUntil > state.now)
      ? Number.POSITIVE_INFINITY
      : state.xpPickupRadius;
    const gained = pickup.update(dt, ship, magnetRadius);
    if (pickup.collected && pickup.type === 'lattice_shard') {
      state.latticeShards += gained;
      pickup.collected = false;
    } else if (pickup.collected && pickup.type === 'gold') {
      state.gold += gained * (state.goldDropMul ?? 1);
      pickup.collected = false;
    } else if (gained > 0) {
      state.xp.add(gained);
      chargeUltimate(gained * 0.5);
    }
  }
  state.effects.update(dt);
  chaseCamera.update(dt, state);
  state.enemies = pruneActors(state.enemies);
  state.projectiles = pruneActors(state.projectiles);
  state.pickups = pruneActors(state.pickups);
  state.hazards = pruneActors(state.hazards);

  if (state.xp.pendingLevelUp && state.phase === PHASES.PLAY && !state.ultimateSelectionOffered) {
    openUltimateDraft();
  } else if (state.xp.pendingLevelUp && state.phase === PHASES.PLAY) {
    openLevelUpDraft();
  }

  if (state.phase === PHASES.PLAY || state.phase === PHASES.BOSS) {
    drawHUD(hud, state);
  }
}

let fpsAccum = 0;
let fpsCount = 0;
let fpsTimer = 0;
function render(dt) {
  if (settings.showFps && fpsEl) {
    fpsAccum += dt ?? 0;
    fpsCount += 1;
    fpsTimer += dt ?? 0;
    if (fpsTimer > 0.5) {
      const fps = Math.round(fpsCount / fpsAccum);
      fpsEl.textContent = `${fps} FPS`;
      fpsAccum = 0;
      fpsCount = 0;
      fpsTimer = 0;
    }
  }
  renderer.render(scene, camera);
}

startLoop(update, render);

window.addEventListener('beforeunload', () => input.detach());

void starfield;
