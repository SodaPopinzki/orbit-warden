import { SpawnDirector } from '../systems/director.js';
import { ParticleSystem } from '../systems/effects.js';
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
    this.xp = 0;
    this.ship = null;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.random = new Random(2);
    this.director = new SpawnDirector();
    this.effects = null;
  }

  init(scene, planet, ship) {
    this.ship = ship;
    this.effects = new ParticleSystem(scene);
    this.particles = this.effects.pool;
    this.director.start(this, scene, planet);
  }
}
