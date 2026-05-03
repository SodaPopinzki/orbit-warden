import * as THREE from 'three';
import { ENTITY_CAPS } from '../config.js';
import { ENEMY_DEFINITIONS, ENEMY_SIZE_TIERS } from '../data/enemies.js';
import { Hazard } from './hazard.js';
import { Projectile } from './projectile.js';
import {
  greatCircleStep,
  headingToTangent,
  projectToSurface,
  surfaceTangent,
  surfaceUp,
  tangentFrame,
} from '../world/sphericalMath.js';

const HOVER_HEIGHT = 1;
const TURN_LERP_RATE = 0.8;
const SCRATCH_AXIS = new THREE.Vector3();
const SCRATCH_QUATERNION = new THREE.Quaternion();

function geometryFor(definition, radius) {
  if (definition.id === 'drift_rock') {
    return new THREE.IcosahedronGeometry(radius, 1);
  }

  if (definition.id === 'skim_drone') {
    return new THREE.TetrahedronGeometry(radius);
  }

  if (definition.id === 'splitter') {
    return new THREE.OctahedronGeometry(radius);
  }

  if (definition.behavior === 'turret') {
    return new THREE.CylinderGeometry(radius * 0.7, radius, radius * 1.4, 8);
  }

  if (definition.behavior === 'circle') {
    return new THREE.ConeGeometry(radius, radius * 1.8, 5);
  }

  return new THREE.BoxGeometry(radius * 1.5, radius * 1.5, radius * 1.5);
}

function headingToward(position, target, planetCenter) {
  const frame = tangentFrame(position, planetCenter);
  const direction = surfaceTangent(position, target.clone().sub(position), planetCenter);
  return Math.atan2(direction.dot(frame.right), direction.dot(frame.forward));
}

function lerpAngle(from, to, amount) {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * amount;
}

export class Enemy {
  constructor(scene, planet, definitionId, position, sizeTier = 'large', random = Math.random) {
    this.scene = scene;
    this.planet = planet;
    this.def = ENEMY_DEFINITIONS[definitionId] ?? ENEMY_DEFINITIONS.drift_rock;
    this.sizeTier = sizeTier;
    this.alive = true;
    this.heading = random() * Math.PI * 2;
    this.rotationSpeed = -1.5 + random() * 3;
    this.velocity = new THREE.Vector3();
    this.speedMultiplier = 1;
    this.statusSpeedMul = 1;
    this.hpMultiplier = 1;
    this.fireTimer = (this.def.fireInterval ?? 1.8) * (0.45 + random() * 0.45);
    this.dashTimer = (this.def.dashInterval ?? 3) * (0.6 + random() * 0.4);
    this.dashTimeRemaining = 0;
    this.dashHeading = this.heading;
    this.teleportTimer = (this.def.teleportInterval ?? 3) * (0.5 + random() * 0.5);
    this.flashTimer = 0;
    this.whipTimer = 0;
    this.damage = this.def.dmg ?? 0;
    this.eliteScale = 1;

    const tier = ENEMY_SIZE_TIERS[sizeTier] ?? ENEMY_SIZE_TIERS.large;
    const radius = this.def.radius * tier.scale;
    const geometry = geometryFor(this.def, radius);
    const material = new THREE.MeshStandardMaterial({
      color: this.def.color,
      emissive: this.def.color,
      emissiveIntensity: 0.2,
      roughness: 0.72,
      metalness: 0.08,
    });

    this.mesh = new THREE.Group();
    this.material = material;
    this.body = new THREE.Mesh(geometry, material);
    this.mesh.add(this.body);

    if (this.def.id === 'armored') {
      const armorGeometry = new THREE.BoxGeometry(radius * 0.36, radius * 0.36, radius * 0.36);
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        const plate = new THREE.Mesh(armorGeometry, material);
        plate.position.set(Math.cos(angle) * radius * 1.1, Math.sin(angle) * radius * 1.1, 0);
        plate.rotation.z = angle;
        this.mesh.add(plate);
      }
    }

    this.position = this.mesh.position;
    this.position.copy(projectToSurface(
      position,
      planet.getCenter(),
      planet.getRadius() + HOVER_HEIGHT,
    ));
    this.hp = tier.hp ?? this.def.hp;
    this.velocity.copy(headingToTangent(this.position, this.heading, planet.getCenter()))
      .multiplyScalar(this.def.speed);

    scene.add(this.mesh);
    this.orient();
  }

  update(dt, state) {
    if (!this.alive) {
      return;
    }

    const center = this.planet.getCenter();
    this.speedOverride = null;
    this.statusSpeedMul = 1;
    this.flashTimer = Math.max(0, this.flashTimer - dt);
    this.material.emissiveIntensity = this.flashTimer > 0 ? 1.25 : 0.2;

    if ((this.stunnedUntil ?? 0) > state.now) {
      this.position.copy(projectToSurface(this.position, center, this.planet.getRadius() + HOVER_HEIGHT));
      this.orient();
      return;
    }

    if (state.flags?.nullField && state.ship?.alive && this.position.distanceTo(state.ship.position) <= 12) {
      this.statusSpeedMul *= 0.5;
    }

    if (this.def.behavior === 'drift') {
      this.heading += this.rotationSpeed * dt * 0.3;
    } else if (this.def.behavior === 'chase' && state.ship) {
      const target = state.ghostDecoy?.active ? state.ghostDecoy.position : state.ship.position;
      const targetHeading = headingToward(this.position, target, center);
      this.heading = lerpAngle(this.heading, targetHeading, Math.min(TURN_LERP_RATE * dt, 1));
      this.updateWhip(dt, state);
    } else if (this.def.behavior === 'turret' && state.ship) {
      const target = state.ghostDecoy?.active ? state.ghostDecoy.position : state.ship.position;
      this.heading = headingToward(this.position, target, center);
      this.updateFire(dt, state);
      this.velocity.set(0, 0, 0);
      this.position.copy(projectToSurface(this.position, center, this.planet.getRadius() + HOVER_HEIGHT));
      this.orient();
      return;
    } else if (this.def.behavior === 'dash' && state.ship) {
      this.updateDash(dt, state, center);
    } else if (this.def.behavior === 'teleport') {
      this.updateTeleport(dt, state, center);
    } else if (this.def.behavior === 'circle' && state.ship) {
      this.updateCircle(dt, state, center);
    }

    this.velocity.copy(headingToTangent(this.position, this.heading, center))
      .multiplyScalar(this.getSpeed());
    this.position.copy(greatCircleStep(
      this.position,
      this.heading,
      this.getSpeed() * dt,
      this.planet.getRadius() + HOVER_HEIGHT,
      center,
    ));
    this.position.copy(projectToSurface(this.position, center, this.planet.getRadius() + HOVER_HEIGHT));
    this.orient();

    SCRATCH_AXIS.copy(surfaceUp(this.position, center));
    SCRATCH_QUATERNION.setFromAxisAngle(SCRATCH_AXIS, this.rotationSpeed * dt);
    this.body.quaternion.multiply(SCRATCH_QUATERNION);
  }

  updateDash(dt, state, center) {
    this.heading += this.rotationSpeed * dt * 0.12;
    this.dashTimer -= dt;

    if (this.dashTimer <= 0) {
      this.dashTimeRemaining = this.def.dashDuration ?? 0.5;
      this.dashHeading = headingToward(this.position, state.ship.position, center);
      this.invulnerableUntil = state.now + this.dashTimeRemaining;
      this.dashTimer = this.def.dashInterval ?? 3;
    }

    if (this.dashTimeRemaining > 0) {
      this.dashTimeRemaining = Math.max(0, this.dashTimeRemaining - dt);
      this.heading = lerpAngle(this.heading, this.dashHeading, 0.9);
      const dashSpeed = 8 / Math.max(this.def.dashDuration ?? 0.5, 0.1);
      this.speedOverride = ((this.def.speed ?? 0) * this.speedMultiplier) + dashSpeed;
    }
  }

  updateTeleport(dt, state, center) {
    this.teleportTimer -= dt;
    if (this.teleportTimer > 0) {
      return;
    }

    const heading = state.random.range(0, Math.PI * 2);
    const distance = state.random.range(15, 30);
    this.position.copy(greatCircleStep(
      this.position,
      heading,
      distance,
      this.planet.getRadius() + HOVER_HEIGHT,
      center,
    ));
    this.heading = state.ship ? headingToward(this.position, state.ship.position, center) : heading;
    this.flashTimer = 0.28;
    this.teleportTimer = this.def.teleportInterval ?? 3;
  }

  updateCircle(dt, state, center) {
    const target = state.ghostDecoy?.active ? state.ghostDecoy.position : state.ship.position;
    const targetHeading = headingToward(this.position, target, center);
    const distance = this.position.distanceTo(state.ship.position);
    const desired = this.def.circleRadius ?? 12;

    if (distance > desired + 2) {
      this.heading = lerpAngle(this.heading, targetHeading, Math.min(1.5 * dt, 1));
    } else if (distance < desired - 2) {
      this.heading = lerpAngle(this.heading, targetHeading + Math.PI, Math.min(1.5 * dt, 1));
    } else {
      this.heading = lerpAngle(this.heading, targetHeading + Math.PI / 2, Math.min(1.7 * dt, 1));
    }

    this.updateFire(dt, state);
  }

  updateFire(dt, state) {
    this.fireTimer -= dt;
    if (this.fireTimer > 0 || !state.ship?.alive || state.projectiles.length >= ENTITY_CAPS.projectiles) {
      return;
    }

    const center = this.planet.getCenter();
    const target = state.ghostDecoy?.active ? state.ghostDecoy.position : state.ship.position;
    const heading = headingToward(this.position, target, center);
    state.projectiles.push(new Projectile(
      this.scene,
      this.planet,
      this.position,
      heading,
      'enemy',
      this.damage,
      {
        faction: 'enemy',
        color: this.def.color,
        speed: this.def.projectileSpeed ?? 18,
        lifetime: 4,
        radius: 0.28,
      },
    ));
    this.fireTimer = this.def.fireInterval ?? 1.6;
  }

  updateWhip(dt, state) {
    this.whipTimer -= dt;
    if (this.whipTimer > 0 || !this.def.whipRange || !state.ship?.alive) {
      return;
    }

    if (state.ship.position.distanceTo(this.position) <= this.def.whipRange + state.ship.getRadius()) {
      state.ship.takeDamage(this.def.whipDamage ?? this.damage, state.now);
      this.flashTimer = 0.18;
      this.whipTimer = 1.15;
    }
  }

  orient() {
    const center = this.planet.getCenter();
    const up = surfaceUp(this.position, center);
    this.mesh.up.copy(up);
    this.mesh.lookAt(this.position.clone().add(headingToTangent(this.position, this.heading, center)));
  }

  takeDamage(amount) {
    if (this.dashTimeRemaining > 0) {
      return false;
    }

    this.hp -= amount;
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }

    return false;
  }

  split(random = Math.random) {
    if (!this.def.splitsInto || this.sizeTier === 'small') {
      return [];
    }

    const nextTier = this.def.splitsInto === 'small' ? 'small' : 'medium';
    const count = this.def.splitCount ?? 2;
    const children = [];

    for (let i = 0; i < count; i += 1) {
      const child = new Enemy(this.scene, this.planet, this.def.id, this.position, nextTier, random);
      child.heading = this.heading + ((i / count) * Math.PI * 2) + (-0.35 + random() * 0.7);
      children.push(child);
    }

    return children;
  }

  spawnDeathTrigger(state) {
    if (this.def.onDeath === 'lava_pool') {
      state.hazards.push(new Hazard(this.scene, this.planet, this.position, 'lava_pool'));
      return;
    }

    if (this.def.onDeath === 'spore_burst') {
      const count = 5;
      for (let i = 0; i < count; i += 1) {
        const position = greatCircleStep(
          this.position,
          (i / count) * Math.PI * 2,
          2.3,
          this.planet.getRadius() + HOVER_HEIGHT,
          this.planet.getCenter(),
        );
        const spore = new Enemy(this.scene, this.planet, 'spore', position, 'small', () => state.random.next());
        spore.heading = headingToward(spore.position, state.ship.position, this.planet.getCenter())
          + state.random.range(-0.7, 0.7);
        state.enemies.push(spore);
      }
      return;
    }

    if (this.def.onDeath === 'shard_burst') {
      const count = 8;
      for (let i = 0; i < count && state.projectiles.length < ENTITY_CAPS.projectiles; i += 1) {
        const heading = (i / count) * Math.PI * 2;
        state.projectiles.push(new Projectile(
          this.scene,
          this.planet,
          this.position,
          heading,
          'frag',
          5,
          {
            faction: 'enemy',
            color: this.def.color,
            homingTarget: state.ship,
            turnRate: 3,
            speed: 22,
            lifetime: 1.5,
            radius: 0.24,
          },
        ));
      }
    }
  }

  applyDifficulty(hpMultiplier, speedMultiplier) {
    this.hpMultiplier = hpMultiplier;
    this.speedMultiplier = speedMultiplier;
    const tier = ENEMY_SIZE_TIERS[this.sizeTier] ?? ENEMY_SIZE_TIERS.large;
    this.hp = Math.ceil((tier.hp ?? this.def.hp) * this.hpMultiplier);
  }

  getSpeed() {
    return this.speedOverride ?? ((this.def.speed ?? 0) * this.speedMultiplier * this.statusSpeedMul);
  }

  getRadius() {
    const tier = ENEMY_SIZE_TIERS[this.sizeTier] ?? ENEMY_SIZE_TIERS.large;
    return this.def.radius * tier.scale * this.eliteScale;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.traverse((object) => {
      if (object.geometry) {
        object.geometry.dispose();
      }
      if (object.material) {
        object.material.dispose();
      }
    });
  }
}
