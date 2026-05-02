import { ENTITY_CAPS } from '../config.js';
import { Enemy } from '../entities/enemy.js';
import { greatCircleStep } from '../world/sphericalMath.js';

const SPAWN_TABLE = [
  { id: 'drift_rock', weight: 0.6 },
  { id: 'skim_drone', weight: 0.25 },
  { id: 'armored', weight: 0.1 },
  { id: 'splitter', weight: 0.05 },
];

export class SpawnDirector {
  constructor() {
    this.spawnTimer = 0;
    this.spawnInterval = 1.6;
    this.scene = null;
    this.planet = null;
  }

  start(state, scene, planet) {
    this.scene = scene;
    this.planet = planet;
    state.director = this;
  }

  update(dt, state) {
    if (!this.scene || !this.planet || !state.ship) {
      return;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0 || state.enemies.length >= ENTITY_CAPS.enemies) {
      return;
    }

    const type = this.pickEnemy(state.random.next());
    const heading = state.random.range(0, Math.PI * 2);
    const distance = state.random.range(60, 80);
    const position = greatCircleStep(
      state.ship.position,
      heading,
      distance,
      this.planet.getRadius() + 1,
      this.planet.getCenter(),
    );
    const enemy = new Enemy(
      this.scene,
      this.planet,
      type,
      position,
      'large',
      () => state.random.next(),
    );

    state.enemies.push(enemy);
    this.spawnTimer = this.spawnInterval + state.random.range(-0.35, 0.45);
  }

  pickEnemy(roll) {
    let cursor = 0;
    for (const entry of SPAWN_TABLE) {
      cursor += entry.weight;
      if (roll <= cursor) {
        return entry.id;
      }
    }

    return SPAWN_TABLE[0].id;
  }
}

export class Director extends SpawnDirector {}
