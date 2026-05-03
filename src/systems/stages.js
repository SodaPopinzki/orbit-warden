import * as THREE from 'three';
import { BOSS_SPAWN_SECONDS } from '../config.js';
import { BIOMES } from '../data/biomes.js';

const TRANSITION_SECONDS = 1.5;
const STAGE_CLEAR_SECONDS = 5;

function colorOf(value) {
  return new THREE.Color(value);
}

export class StageSystem {
  constructor() {
    this.currentStage = 0;
    this.stageTimer = 0;
    this.stagePhase = 'INTRO';
    this.clearTimer = 0;
    this.transitionTimer = 0;
    this.transition = null;
    this.context = null;
  }

  start(state, context = {}) {
    this.context = context;
    this.currentStage = 0;
    this.stageTimer = 0;
    this.stagePhase = 'SURVIVE';
    this.clearTimer = 0;
    state.stageSystem = this;
    this.syncState(state);
    this.applyBiome(state, this.currentStage, true);
  }

  update(dt, state) {
    this.syncState(state);
    this.updateTransition(dt);

    if (this.stagePhase === 'SURVIVE') {
      this.stageTimer += dt;
      const biome = this.getBiome();
      const duration = state.endless ? BOSS_SPAWN_SECONDS : biome.duration;
      if (this.stageTimer >= duration) {
        this.stagePhase = 'BOSS';
        state.phase = 'BOSS';
        state.bosses?.spawnFor(this.currentStage, state);
      }
    } else if (this.stagePhase === 'CLEAR') {
      this.clearTimer += dt;
      if (this.clearTimer >= STAGE_CLEAR_SECONDS) {
        this.advanceBiome(state);
      }
    }

    this.syncState(state);
  }

  advanceBiome(state) {
    this.currentStage += 1;
    this.stageTimer = 0;
    this.clearTimer = 0;

    if (this.currentStage >= BIOMES.length) {
      this.currentStage = BIOMES.length;
      state.endless = true;
      this.stagePhase = 'SURVIVE';
      this.stageTimer = 0;
      this.syncState(state);
      return;
    }

    this.stagePhase = 'SURVIVE';
    this.applyBiome(state, this.currentStage);
    this.syncState(state);
  }

  applyBiome(state, biomeIndex, immediate = false) {
    const biome = BIOMES[biomeIndex];
    const scene = this.context.scene ?? state.scene;
    const planet = this.context.planet ?? state.planet;
    const ambientLight = this.context.ambientLight;
    const sunLight = this.context.sunLight;

    state.currentBiome = biome;
    state.director?.applyBiome(biome);
    state.stageStartStats = {
      time: state.now,
      kills: state.kills,
      xp: state.xp.totalEarned ?? 0,
      gold: state.gold ?? 0,
    };

    if (!scene || !planet || immediate) {
      if (scene) {
        scene.fog = new THREE.Fog(biome.fogColor, biome.fogNear, biome.fogFar);
      }
      if (planet?.mesh?.material) {
        planet.mesh.material.color.copy(colorOf(biome.color));
      }
      if (ambientLight) {
        ambientLight.color.copy(colorOf(biome.ambientColor));
      }
      if (sunLight) {
        sunLight.color.copy(colorOf(biome.sunColor));
      }
      return;
    }

    if (!scene.fog) {
      scene.fog = new THREE.Fog(biome.fogColor, biome.fogNear, biome.fogFar);
    }

    this.transitionTimer = TRANSITION_SECONDS;
    this.transition = {
      biome,
      scene,
      planet,
      ambientLight,
      sunLight,
      fromPlanet: planet.mesh.material.color.clone(),
      toPlanet: colorOf(biome.color),
      fromFog: scene.fog.color.clone(),
      toFog: colorOf(biome.fogColor),
      fromFogNear: scene.fog.near,
      toFogNear: biome.fogNear,
      fromFogFar: scene.fog.far,
      toFogFar: biome.fogFar,
      fromAmbient: ambientLight?.color.clone() ?? colorOf(biome.ambientColor),
      toAmbient: colorOf(biome.ambientColor),
      fromSun: sunLight?.color.clone() ?? colorOf(biome.sunColor),
      toSun: colorOf(biome.sunColor),
    };
  }

  updateTransition(dt) {
    if (!this.transition) {
      return;
    }

    this.transitionTimer = Math.max(0, this.transitionTimer - dt);
    const t = 1 - (this.transitionTimer / TRANSITION_SECONDS);
    const eased = t * t * (3 - 2 * t);
    const { scene, planet, ambientLight, sunLight } = this.transition;

    planet.rotationY += ((Math.PI * 2) / BIOMES.length / TRANSITION_SECONDS) * dt;
    planet.mesh.material.color.copy(this.transition.fromPlanet).lerp(this.transition.toPlanet, eased);
    scene.fog.color.copy(this.transition.fromFog).lerp(this.transition.toFog, eased);
    scene.fog.near = THREE.MathUtils.lerp(this.transition.fromFogNear, this.transition.toFogNear, eased);
    scene.fog.far = THREE.MathUtils.lerp(this.transition.fromFogFar, this.transition.toFogFar, eased);
    if (ambientLight) {
      ambientLight.color.copy(this.transition.fromAmbient).lerp(this.transition.toAmbient, eased);
    }
    if (sunLight) {
      sunLight.color.copy(this.transition.fromSun).lerp(this.transition.toSun, eased);
    }

    if (this.transitionTimer <= 0) {
      this.transition = null;
    }
  }

  getBiome() {
    return BIOMES[this.currentStage] ?? BIOMES[BIOMES.length - 1];
  }

  getRemainingSeconds() {
    if (this.stagePhase === 'CLEAR') {
      return 0;
    }

    const biome = this.getBiome();
    const duration = this.currentStage >= BIOMES.length ? BOSS_SPAWN_SECONDS : biome.duration;
    return Math.max(0, duration - this.stageTimer);
  }

  stageStats(state) {
    const start = state.stageStartStats ?? {};
    return {
      time: this.stageTimer,
      kills: state.kills - (start.kills ?? 0),
      xp: (state.xp.totalEarned ?? 0) - (start.xp ?? 0),
      gold: (state.gold ?? 0) - (start.gold ?? 0),
    };
  }

  syncState(state) {
    state.currentStage = this.currentStage;
    state.stageTimer = this.stageTimer;
    state.stagePhase = this.stagePhase;
    state.currentBiome = this.getBiome();
    state.stageRemaining = this.getRemainingSeconds();
    state.stageTransitioning = Boolean(this.transition);
  }
}
