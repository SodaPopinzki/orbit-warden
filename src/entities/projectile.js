import * as THREE from 'three';
import { ACCENT_COLOR, ALERT_COLOR, BULLET_LIFETIME, BULLET_SPEED, XP_COLOR } from '../config.js';
import {
  greatCircleStep,
  headingToTangent,
  projectToSurface,
  surfaceUp,
} from '../world/sphericalMath.js';

const PROJECTILE_HOVER = 0.7;

function projectileGeometry(type) {
  if (type === 'nova') {
    return new THREE.RingGeometry(0.7, 1, 40);
  }

  if (type === 'beam') {
    const geometry = new THREE.CylinderGeometry(0.2, 0.2, 6, 10);
    geometry.rotateX(Math.PI / 2);
    return geometry;
  }

  if (type === 'orb') {
    return new THREE.SphereGeometry(0.4, 12, 8);
  }

  if (type === 'frag') {
    return new THREE.IcosahedronGeometry(0.3, 0);
  }

  if (type === 'singularity') {
    return new THREE.SphereGeometry(0.65, 18, 12);
  }

  return new THREE.SphereGeometry(0.15, 10, 8);
}

export class Projectile {
  constructor(scene, planet, position, heading, weaponType = 'cannon', damage = 1, options = {}) {
    this.scene = scene;
    this.planet = planet;
    this.heading = heading;
    this.weaponType = weaponType;
    this.damage = options.damage ?? damage;
    this.lifetime = options.lifetime ?? (weaponType === 'beam' ? 2 : BULLET_LIFETIME);
    this.alive = true;
    this.pierce = options.pierce ?? (weaponType === 'beam' ? 99 : 0);
    this.velocity = new THREE.Vector3();
    this.radius = options.radius ?? null;
    this.speed = options.speed ?? BULLET_SPEED;
    this.homingTarget = options.homingTarget ?? null;
    this.turnRate = options.turnRate ?? 0;
    this.isNova = options.isNova ?? false;
    this.isOrbital = options.isOrbital ?? false;
    this.faction = options.faction ?? 'player';
    this.maxRadius = options.maxRadius ?? 0;
    this.age = 0;
    this.initialLifetime = this.lifetime;
    this.hitIds = new Set();
    this.contactCooldown = options.contactCooldown ?? 0;
    this.spawnedAt = options.spawnedAt ?? 0;
    this.onHit = options.onHit ?? null;
    this.onExpire = options.onExpire ?? null;
    this.customUpdate = options.customUpdate ?? null;
    this.hasTriggered = false;

    const projectileColor = options.color
      ?? (this.faction === 'enemy' ? ALERT_COLOR : (weaponType === 'nova' ? XP_COLOR : ACCENT_COLOR));

    const material = new THREE.MeshStandardMaterial({
      color: projectileColor,
      emissive: projectileColor,
      emissiveIntensity: weaponType === 'nova' ? 1.2 : 0.9,
      roughness: 0.35,
      transparent: weaponType === 'nova',
      opacity: weaponType === 'nova' ? 0.7 : 1,
      side: weaponType === 'nova' ? THREE.DoubleSide : THREE.FrontSide,
    });

    this.mesh = new THREE.Mesh(projectileGeometry(weaponType), material);
    this.position = this.mesh.position;
    this.position.copy(projectToSurface(
      position,
      planet.getCenter(),
      planet.getRadius() + PROJECTILE_HOVER,
    ));

    scene.add(this.mesh);
    this.orient();
  }

  update(dt, planet = this.planet) {
    if (!this.alive) {
      return;
    }

    this.planet = planet;
    if (this.customUpdate) {
      this.customUpdate(this, dt, planet);
      if (!this.alive) {
        return;
      }
    }
    const center = planet.getCenter();

    if (this.isNova) {
      this.age += dt;
      const progress = Math.min(this.age / this.initialLifetime, 1);
      this.radius = this.maxRadius * progress;
      this.mesh.scale.setScalar(Math.max(this.radius, 0.01));
      this.position.copy(projectToSurface(this.position, center, planet.getRadius() + PROJECTILE_HOVER));
      this.lifetime -= dt;
      this.alive = this.lifetime > 0;
      if (!this.alive && this.onExpire && !this.hasTriggered) {
        this.hasTriggered = true;
        this.onExpire(this);
      }
      this.orient();
      return;
    }

    if (this.homingTarget?.alive) {
      const targetDirection = this.homingTarget.position.clone().sub(this.position);
      const targetHeading = this.headingFromDirection(targetDirection, center);
      const delta = Math.atan2(Math.sin(targetHeading - this.heading), Math.cos(targetHeading - this.heading));
      this.heading += THREE.MathUtils.clamp(delta, -this.turnRate * dt, this.turnRate * dt);
    }

    this.velocity.copy(headingToTangent(this.position, this.heading, center)).multiplyScalar(this.speed);
    if (this.speed > 0) {
      this.position.copy(greatCircleStep(
        this.position,
        this.heading,
        this.speed * dt,
        planet.getRadius() + PROJECTILE_HOVER,
        center,
      ));
    }
    this.position.copy(projectToSurface(this.position, center, planet.getRadius() + PROJECTILE_HOVER));
    this.lifetime -= dt;
    this.alive = this.lifetime > 0;
    if (!this.alive && this.onExpire && !this.hasTriggered) {
      this.hasTriggered = true;
      this.onExpire(this);
    }
    this.orient();
  }

  orient() {
    const center = this.planet.getCenter();
    const up = surfaceUp(this.position, center);
    this.mesh.up.copy(up);
    this.mesh.lookAt(this.position.clone().add(headingToTangent(this.position, this.heading, center)));
  }

  headingFromDirection(direction, center) {
    const tangent = direction.clone().sub(
      surfaceUp(this.position, center).multiplyScalar(direction.dot(surfaceUp(this.position, center))),
    ).normalize();
    const frameForward = headingToTangent(this.position, 0, center);
    const frameRight = headingToTangent(this.position, Math.PI / 2, center);
    return Math.atan2(tangent.dot(frameRight), tangent.dot(frameForward));
  }

  getRadius() {
    if (this.radius !== null) {
      return this.radius;
    }

    if (this.isNova) {
      return this.radius ?? 0;
    }

    if (this.weaponType === 'beam') {
      return 0.5;
    }

    if (this.weaponType === 'orb') {
      return 0.4;
    }

    if (this.weaponType === 'frag') {
      return 0.3;
    }

    if (this.weaponType === 'singularity') {
      return this.radius ?? 0.65;
    }

    return 0.2;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
