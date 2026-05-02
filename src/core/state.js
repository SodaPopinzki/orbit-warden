import { SpawnDirector } from '../systems/director.js';
import { ParticleSystem } from '../systems/effects.js';
import { WeaponManager } from '../systems/weapons.js';
import { Random } from '../utils/random.js';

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
    this.xp = 0;
    this.ship = null;
    this.scene = null;
    this.planet = null;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.random = new Random(2);
    this.director = new SpawnDirector();
    this.effects = null;
    this.weapons = new WeaponManager();
    this.combo = { value: 1, timer: 0, lastIncrementAt: 0, max: 10 };
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.kills = 0;
    this.lives = 3;
    this.startedAt = 0;
    this.wave = 1;
    this.spawnPosition = null;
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
