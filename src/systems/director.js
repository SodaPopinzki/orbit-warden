import { ENTITY_CAPS } from '../config.js';
import { BIOMES } from '../data/biomes.js';
import { Elite, ELITE_TYPES_BY_BIOME } from '../entities/elite.js';
import { Enemy } from '../entities/enemy.js';
import { greatCircleStep } from '../world/sphericalMath.js';

function weightedPick(weights, roll) {
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let cursor = 0;

  for (const [id, weight] of entries) {
    cursor += weight / total;
    if (roll <= cursor) {
      return id;
    }
  }

  return entries[0]?.[0] ?? 'drift_rock';
}

export class Director {
  constructor() {
    this.spawnTimer = 0;
    this.budget = 0;
    this.weights = {};
    this.interval = 1.6;
    this.eliteTimer = 90;
    this.scene = null;
    this.planet = null;
    this.biome = BIOMES[0];
  }

  start(state, scene, planet) {
    this.scene = scene;
    this.planet = planet;
    state.director = this;
    this.applyBiome(BIOMES[0]);
  }

  applyBiome(biome) {
    this.biome = biome;
    this.weights = { ...biome.enemyWeights };
    this.interval = biome.spawnInterval;
    this.spawnTimer = Math.min(this.spawnTimer, this.interval);
  }

  update(dt, state) {
    if (!this.scene || !this.planet || !state.ship || state.stagePhase === 'CLEAR' || state.stagePhase === 'BOSS') {
      return;
    }

    this.budget += dt;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && state.enemies.length < ENTITY_CAPS.enemies) {
      this.spawnEnemy(state);
      this.spawnTimer = this.interval * state.random.range(0.85, 1.15);
    }

    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0 && state.now > 90 && state.enemies.length < ENTITY_CAPS.enemies) {
      this.spawnElite(state);
      this.eliteTimer = Math.max(25, 60 - (state.currentStage ?? 0) * 5);
    }
  }

  spawnEnemy(state) {
    const enemy = new Enemy(
      this.scene,
      this.planet,
      weightedPick(this.weights, state.random.next()),
      this.spawnPosition(state, 60, 90),
      'large',
      () => state.random.next(),
    );
    this.applyDifficulty(enemy, state);
    state.enemies.push(enemy);
  }

  spawnElite(state) {
    const eliteType = ELITE_TYPES_BY_BIOME[this.biome.id] ?? ELITE_TYPES_BY_BIOME.reefs;
    const elite = new Elite(
      this.scene,
      this.planet,
      eliteType.id,
      this.spawnPosition(state, 65, 88),
      () => state.random.next(),
    );
    this.applyDifficulty(elite, state);
    state.enemies.push(elite);
  }

  spawnPosition(state, minDistance, maxDistance) {
    return greatCircleStep(
      state.ship.position,
      state.random.range(0, Math.PI * 2),
      state.random.range(minDistance, maxDistance),
      this.planet.getRadius() + 1,
      this.planet.getCenter(),
    );
  }

  applyDifficulty(enemy, state) {
    const stageTimer = state.stageTimer ?? state.now;
    const steps = Math.max(0, Math.floor(stageTimer / 30));
    const hpMultiplier = Math.min(2, 1.05 ** steps);
    const speedMultiplier = Math.min(2, 1.02 ** steps);
    enemy.applyDifficulty(hpMultiplier, speedMultiplier);
  }
}

export class SpawnDirector extends Director {}
