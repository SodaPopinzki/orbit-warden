import * as THREE from 'three';
import { ACCENT_COLOR, BULLET_LIFETIME, BULLET_SPEED } from '../config.js';
import {
  greatCircleStep,
  headingToTangent,
  projectToSurface,
  surfaceUp,
} from '../world/sphericalMath.js';

const PROJECTILE_HOVER = 0.7;

function projectileGeometry(type) {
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

  return new THREE.SphereGeometry(0.15, 10, 8);
}

export class Projectile {
  constructor(scene, planet, position, heading, weaponType = 'cannon', damage = 1) {
    this.scene = scene;
    this.planet = planet;
    this.heading = heading;
    this.weaponType = weaponType;
    this.damage = damage;
    this.lifetime = weaponType === 'beam' ? 2 : BULLET_LIFETIME;
    this.alive = true;
    this.pierce = weaponType === 'beam' ? 99 : 0;
    this.velocity = new THREE.Vector3();

    const material = new THREE.MeshStandardMaterial({
      color: ACCENT_COLOR,
      emissive: ACCENT_COLOR,
      emissiveIntensity: 0.9,
      roughness: 0.35,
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
    const center = planet.getCenter();
    this.velocity.copy(headingToTangent(this.position, this.heading, center))
      .multiplyScalar(BULLET_SPEED);
    this.position.copy(greatCircleStep(
      this.position,
      this.heading,
      BULLET_SPEED * dt,
      planet.getRadius() + PROJECTILE_HOVER,
      center,
    ));
    this.position.copy(projectToSurface(this.position, center, planet.getRadius() + PROJECTILE_HOVER));
    this.lifetime -= dt;
    this.alive = this.lifetime > 0;
    this.orient();
  }

  orient() {
    const center = this.planet.getCenter();
    const up = surfaceUp(this.position, center);
    this.mesh.up.copy(up);
    this.mesh.lookAt(this.position.clone().add(headingToTangent(this.position, this.heading, center)));
  }

  getRadius() {
    if (this.weaponType === 'beam') {
      return 0.5;
    }

    if (this.weaponType === 'orb') {
      return 0.4;
    }

    if (this.weaponType === 'frag') {
      return 0.3;
    }

    return 0.2;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
