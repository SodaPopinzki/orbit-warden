import { SpawnDirector } from '../systems/director.js';
import { ParticleSystem } from '../systems/effects.js';
import { UpgradeSystem } from '../systems/upgrades.js';
import { WeaponManager } from '../systems/weapons.js';
import { XPSystem } from '../systems/xp.js';
import { createRelicCollection } from '../data/relics.js';
import { Random } from '../utils/random.js';
import { BULLET_SPEED, SHIP_HP_BASE, SHIP_MAX_SPEED } from '../config.js';
import { EvolutionSystem } from '../systems/evolutions.js';
import { SkillManager } from '../systems/skills.js';
import { UltimateManager } from '../systems/ultimates.js';
import { ShakeController } from '../systems/shake.js';

export const PHASES = {
  TITLE: 'TITLE',
  HANGAR: 'HANGAR',
  SETTINGS: 'SETTINGS',
  PLAY: 'PLAY',
  LEVELUP: 'LEVELUP',
  ULTIMATE: 'ULTIMATE',
  RELIC: 'RELIC',
  BOSS: 'BOSS',
  OVER: 'OVER',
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
    this.activeBoss = null;
    this.bosses = null;
    this.pendingRelics = [];
    this.random = new Random(2);
    this.director = new SpawnDirector();
    this.effects = null;
    this.activeEffects = [];
    this.weapons = new WeaponManager();
    this.upgrades = new UpgradeSystem();
    this.evolutions = new EvolutionSystem();
    this.skills = new SkillManager();
    this.ultimates = new UltimateManager();
    this.passives = { owned: [] };
    this.relics = createRelicCollection();
    this.flags = {
      dashAvailable: false,
      homingBullets: false,
      overdrive: false,
      shieldOnWaveStart: false,
      shipMassDamage: false,
      warpCoil: false,
      rareDraftBias: false,
      echoCrystal: false,
    };
    this.shipMods = {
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
    this.maxWeapons = 6;
    this.combo = { value: 1, timer: 0, lastIncrementAt: 0, max: 10 };
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.kills = 0;
    this.lives = 3;
    this.startedAt = 0;
    this.wave = 1;
    this.gold = 0;
    this.latticeShards = 0;
    this.ultimateCharge = 0;
    this.ultimateDraft = [];
    this.ultimateSelectionOffered = false;
    this.timeScale = 1;
    this.ultimateChargeMul = 1;
    this.goldDropMul = 1;
    this.killsForChrono = 0;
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
    this.echoCrystalHits = 0;
    this.bossIntroUntil = 0;
    this.bossIntroStartedAt = 0;
    this.cameraTilt = null;
    this.cameraZoomPulse = null;
    this.shake = new ShakeController();
    this.damageFlash = 0;
    this.runBossKills = 0;
    this.shipClass = 'drifter';
    this.waveModifier = null;
    this.waveModifierShownUntil = 0;
    this.lastWaveModifierAt = -Infinity;
    this.timeScaleTarget = 1;
    this.timeScaleTimer = 0;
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
