import * as THREE from 'three';
import { BULLET_SPEED, CAMERA_BOOT_FOV, CAMERA_NEAR, CAMERA_RENDER_FAR, SHIP_HP_BASE, SHIP_MAX_SPEED } from './config.js';
import { InputSystem } from './core/input.js';
import { startLoop } from './core/gameLoop.js';
import { GameState, PHASES } from './core/state.js';
import { BIOMES } from './data/biomes.js';
import { Pickup } from './entities/pickup.js';
import { Ship } from './entities/ship.js';
import { drawHUD } from './render/hud.js';
import { drawGameOver, drawStageClear } from './render/screens.js';
import { drawUpgradeScreen } from './render/upgradeScreen.js';
import { bulletsVsEnemies, enemyProjectilesVsShip, novaVsEnemies, shipVsEnemies } from './systems/collision.js';
import { StageSystem } from './systems/stages.js';
import { UpgradeSystem } from './systems/upgrades.js';
import { XPSystem } from './systems/xp.js';
import { ChaseCamera } from './world/camera.js';
import { Planet } from './world/planet.js';
import { Starfield } from './world/starfield.js';
import './style.css';

const app = document.querySelector('#app');
const hud = document.querySelector('#hud');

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
state.init(scene, planet, ship);
stageSystem.start(state, {
  scene,
  planet,
  ambientLight: hemiLight,
  sunLight,
});
let levelUpOpen = false;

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

function applyProjectileHits(hits) {
  for (const { projectile, enemy } of hits) {
    state.shotsHit += 1;
    if (enemy.takeDamage(projectile.damage)) {
      handleEnemyDeath(enemy);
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
  state.passives = { owned: [] };
  state.flags = {
    dashAvailable: false,
    homingBullets: false,
    overdrive: false,
    shieldOnWaveStart: false,
    shipMassDamage: false,
    warpCoil: false,
  };
  state.shipMods = {
    maxSpeed: SHIP_MAX_SPEED,
    maxHp: SHIP_HP_BASE,
    bulletSpeed: BULLET_SPEED,
    bulletDamage: 1,
    cooldownMul: 1,
    cooldownBurstUntil: 0,
    beamPierce: 0,
  };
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

  state.phase = PHASES.LEVELUP;
  levelUpOpen = true;
  drawUpgradeScreen(hud, state.upgrades.cards, selectUpgrade);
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

  state.lives -= 1;
  if (state.lives <= 0) {
    state.phase = PHASES.OVER;
    saveHighScore();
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
  state.director.spawnTimer = 0;
  state.director.eliteTimer = 90;
  state.weapons = new state.weapons.constructor();
  state.weapons.add('auto_cannon', state);
  stageSystem.start(state, {
    scene,
    planet,
    ambientLight: hemiLight,
    sunLight,
  });
  ship.heading = 0;
  ship.respawn(state.spawnPosition, state.now);
  state.highScore = Number.parseInt(localStorage.getItem('orbitWarden:hs') ?? '0', 10) || 0;
  drawHUD(hud, state);
}

function update(dt) {
  if (input.wasPressed('r') && state.phase === PHASES.OVER) {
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

  state.now += dt;
  planet.update(dt);
  state.combo.timer += dt;
  if (state.combo.timer > 2.2) {
    state.combo.value = 1;
  }

  if (state.phase === PHASES.OVER) {
    state.effects.update(dt);
    chaseCamera.update(dt);
    return;
  }

  if (state.stagePhase === 'CLEAR' && input.wasPressed(' ')) {
    stageSystem.advanceBiome(state);
  }
  stageSystem.update(dt, state);

  if (state.stagePhase === 'CLEAR') {
    state.effects.update(dt);
    chaseCamera.update(dt);
    drawStageClear(hud, state);
    return;
  }

  updateRunTimers();
  updateDashInput();
  ship.update(dt, input, state.now, planet, {
    ...state.shipMods,
    dashBoostUntil: state.dashBoostUntil,
  });
  state.director.update(dt, state);
  for (const enemy of state.enemies) {
    enemy.update(dt, state);
  }
  state.weapons.update(dt, ship, state);
  for (const projectile of state.projectiles) {
    projectile.update(dt, planet);
  }
  for (const hazard of state.hazards) {
    hazard.update(dt, ship, state.now);
  }

  applyProjectileHits(bulletsVsEnemies(state.projectiles, state.enemies));
  applyProjectileHits(novaVsEnemies(state.projectiles, state.enemies));
  handleEnemyProjectileDamage();
  handleShipDamage();
  handleLives();

  for (const pickup of state.pickups) {
    const gained = pickup.update(dt, ship, state.xpPickupRadius);
    if (pickup.collected && pickup.type === 'lattice_shard') {
      state.latticeShards += gained;
      pickup.collected = false;
    } else if (gained > 0) {
      state.xp.add(gained);
    }
  }
  state.effects.update(dt);
  chaseCamera.update(dt);
  state.enemies = pruneActors(state.enemies);
  state.projectiles = pruneActors(state.projectiles);
  state.pickups = pruneActors(state.pickups);
  state.hazards = pruneActors(state.hazards);

  if (state.xp.pendingLevelUp && state.phase === PHASES.PLAY) {
    openLevelUpDraft();
  }

  if (state.phase === PHASES.PLAY) {
    drawHUD(hud, state);
  }
}

function render() {
  renderer.render(scene, camera);
}

startLoop(update, render);

window.addEventListener('beforeunload', () => input.detach());

void starfield;
