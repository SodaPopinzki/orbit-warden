import * as THREE from 'three';
import { ENEMY_DEFINITIONS, ENEMY_SIZE_TIERS } from '../data/enemies.js';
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
    if (this.def.behavior === 'drift') {
      this.heading += this.rotationSpeed * dt * 0.3;
    } else if (this.def.behavior === 'chase' && state.ship) {
      const targetHeading = headingToward(this.position, state.ship.position, center);
      this.heading = lerpAngle(this.heading, targetHeading, Math.min(TURN_LERP_RATE * dt, 1));
    }

    this.velocity.copy(headingToTangent(this.position, this.heading, center))
      .multiplyScalar(this.def.speed);
    this.position.copy(greatCircleStep(
      this.position,
      this.heading,
      this.def.speed * dt,
      this.planet.getRadius() + HOVER_HEIGHT,
      center,
    ));
    this.position.copy(projectToSurface(this.position, center, this.planet.getRadius() + HOVER_HEIGHT));
    this.orient();

    SCRATCH_AXIS.copy(surfaceUp(this.position, center));
    SCRATCH_QUATERNION.setFromAxisAngle(SCRATCH_AXIS, this.rotationSpeed * dt);
    this.body.quaternion.multiply(SCRATCH_QUATERNION);
  }

  orient() {
    const center = this.planet.getCenter();
    const up = surfaceUp(this.position, center);
    this.mesh.up.copy(up);
    this.mesh.lookAt(this.position.clone().add(headingToTangent(this.position, this.heading, center)));
  }

  takeDamage(amount) {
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

  getRadius() {
    const tier = ENEMY_SIZE_TIERS[this.sizeTier] ?? ENEMY_SIZE_TIERS.large;
    return this.def.radius * tier.scale;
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
