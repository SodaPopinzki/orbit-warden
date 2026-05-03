import { SpawnDirector } from '../systems/director.js';
import { ParticleSystem } from '../systems/effects.js';
import { UpgradeSystem } from '../systems/upgrades.js';
import { WeaponManager } from '../systems/weapons.js';
import { XPSystem } from '../systems/xp.js';
import { Random } from '../utils/random.js';
import { BULLET_SPEED, SHIP_HP_BASE, SHIP_MAX_SPEED } from '../config.js';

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
    this.highScore = 0;
    this.xp = new XPSystem();
    this.xpPickupRadius = 4;
    this.ship = null;
    this.scene = null;
    this.planet = null;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.hazards = [];
    this.particles = [];
    this.random = new Random(2);
    this.director = new SpawnDirector();
    this.effects = null;
    this.weapons = new WeaponManager();
    this.upgrades = new UpgradeSystem();
    this.passives = { owned: [] };
    this.flags = {
      dashAvailable: false,
      homingBullets: false,
      overdrive: false,
      shieldOnWaveStart: false,
      shipMassDamage: false,
      warpCoil: false,
    };
    this.shipMods = {
      maxSpeed: SHIP_MAX_SPEED,
      maxHp: SHIP_HP_BASE,
      bulletSpeed: BULLET_SPEED,
      bulletDamage: 1,
      cooldownMul: 1,
      cooldownBurstUntil: 0,
      beamPierce: 0,
    };
    this.combo = { value: 1, timer: 0, lastIncrementAt: 0, max: 10 };
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.kills = 0;
    this.lives = 3;
    this.startedAt = 0;
    this.wave = 1;
    this.gold = 0;
    this.latticeShards = 0;
    this.currentStage = 0;
    this.stageTimer = 0;
    this.stageRemaining = 0;
    this.stagePhase = 'INTRO';
    this.currentBiome = null;
    this.stageSystem = null;
    this.stageStartStats = null;
    this.stageClearStats = null;
    this.endless = false;
    this.spawnPosition = null;
    this.nextWaveShieldAt = 60;
    this.nextOverdriveAt = 8;
    this.lastForwardTapAt = -Infinity;
    this.dashCdUntil = 0;
    this.dashBoostUntil = 0;
    this.shieldOnWaveStart = false;
  }

  init(scene, planet, ship) {
    this.scene = scene;
    this.planet = planet;
    this.ship = ship;
    this.spawnPosition = ship.position.clone();
    this.effects = new ParticleSystem(scene);
    this.particles = this.effects.pool;
    this.highScore = Number.parseInt(localStorage.getItem('orbitWarden:hs') ?? '0', 10) || 0;
    this.weapons.add('auto_cannon', this);
    this.director.start(this, scene, planet);
  }
}
