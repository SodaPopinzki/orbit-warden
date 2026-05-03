import { PHASES } from '../core/state.js';
import { bossForStage } from '../data/bosses.js';
import { draftRelics } from '../data/relics.js';
import { Boss } from '../entities/boss.js';
import { Pickup } from '../entities/pickup.js';
import { audio } from '../audio/sfx.js';
import { meta } from './meta.js';
import { greatCircleStep } from '../world/sphericalMath.js';

function spreadDropPositions(state, origin, count, radius) {
  const positions = [];
  for (let i = 0; i < count; i += 1) {
    positions.push(greatCircleStep(
      origin,
      (i / count) * Math.PI * 2,
      radius,
      state.planet.getRadius() + 0.5,
      state.planet.getCenter(),
    ));
  }
  return positions;
}

export class BossSystem {
  constructor(scene, planet) {
    this.scene = scene;
    this.planet = planet;
    this.activeBoss = null;
    this.spawnedStageKey = null;
  }

  spawnFor(stageIndex, state) {
    const stageKey = state.endless ? 'endless' : String(stageIndex);
    if (this.activeBoss || this.spawnedStageKey === stageKey) {
      return;
    }

    const def = bossForStage(stageIndex, state.endless);
    for (const enemy of state.enemies) {
      enemy.dispose?.();
    }
    for (const projectile of state.projectiles) {
      projectile.dispose?.();
    }
    state.enemies = [];
    state.projectiles = [];

    const position = greatCircleStep(
      state.ship.position,
      state.random.range(0, Math.PI * 2),
      30,
      this.planet.getRadius() + 3,
      this.planet.getCenter(),
    );

    this.activeBoss = new Boss(this.scene, this.planet, def, position);
    this.spawnedStageKey = stageKey;
    state.activeBoss = this.activeBoss;
    state.phase = PHASES.BOSS;
    state.bossIntroStartedAt = state.now;
    state.bossIntroUntil = state.now + 1.5;
    state.cameraZoomPulse = { startedAt: state.now, duration: 1, amount: 32 };
    if (state.flags?.quasarCompass) {
      for (const enemy of state.enemies) {
        if (enemy.sizeTier !== 'large') {
          enemy.alive = false;
        }
      }
    }
    audio.bossSpawn(def.introMusic);
  }

  update(dt, state) {
    if (!this.activeBoss) {
      return;
    }

    this.activeBoss.update(dt, state);
    if (!this.activeBoss.alive) {
      this.onBossDeath(this.activeBoss, state);
      this.activeBoss.dispose();
      this.activeBoss = null;
      state.activeBoss = null;
    }
  }

  onBossDeath(boss, state) {
    audio.bossKill();
    state.shake?.add(35, 0.8);
    state.runBossKills = (state.runBossKills ?? 0) + 1;
    if (boss.def?.id) meta.recordBossKill(boss.def.id);
    state.effects?.spawn(boss.position, 150, {
      color: boss.def.color,
      life: 0.9,
      speed: 22,
      size: 2,
    });

    const dropPositions = spreadDropPositions(state, boss.position, 14, 4);
    state.pickups.push(new Pickup(this.scene, this.planet, dropPositions[0], 'lattice_shard', 1));
    state.pickups.push(new Pickup(this.scene, this.planet, dropPositions[1], 'gold', boss.def.deathDropGold));

    const xpTotal = boss.def.deathDropXp;
    const xpCount = 12;
    const baseValue = Math.floor(xpTotal / xpCount);
    let remainder = xpTotal - baseValue * xpCount;
    for (let i = 0; i < xpCount; i += 1) {
      const value = baseValue + (remainder > 0 ? 1 : 0);
      remainder -= 1;
      state.pickups.push(new Pickup(this.scene, this.planet, dropPositions[(i + 2) % dropPositions.length], 'xp_large', value));
    }

    state.pendingRelics = draftRelics(state, state.flags?.shatterCrown ? 6 : 3);
    state.stageClearStats = state.stageSystem?.stageStats(state) ?? state.stageClearStats;
    if (state.stageSystem) {
      state.stageSystem.stagePhase = 'CLEAR';
      state.stageSystem.clearTimer = 0;
      state.stageSystem.syncState(state);
    } else {
      state.stagePhase = 'CLEAR';
    }
    state.phase = state.pendingRelics.length > 0 ? PHASES.RELIC : PHASES.PLAY;
  }

  reset(state) {
    if (this.activeBoss) {
      this.activeBoss.dispose();
    }
    this.activeBoss = null;
    this.spawnedStageKey = null;
    state.activeBoss = null;
  }
}
