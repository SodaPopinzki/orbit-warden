import * as THREE from 'three';
import { XP_COLOR } from '../config.js';
import { projectToSurface } from '../world/sphericalMath.js';

const PICKUP_HOVER = 0.5;
const PICKUP_SPEED = 18;

export class Pickup {
  constructor(scene, planet, position, type = 'xp_small', value = 1) {
    this.scene = scene;
    this.planet = planet;
    this.type = type;
    this.value = value;
    this.attracted = false;
    this.alive = true;
    this.collected = false;
    this.lifetime = 12;
    const color = type === 'lattice_shard'
      ? 0xffd166
      : (type === 'gold' ? 0xffb000 : XP_COLOR);

    const geometry = new THREE.SphereGeometry(0.3, 12, 8);
    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.75,
      roughness: 0.4,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.position = this.mesh.position;
    this.position.copy(projectToSurface(
      position,
      planet.getCenter(),
      planet.getRadius() + PICKUP_HOVER,
    ));

    scene.add(this.mesh);
  }

  update(dt, ship, magnetRadius) {
    if (!this.alive) {
      return 0;
    }

    const distance = ship.position.distanceTo(this.position);
    if (distance < magnetRadius) {
      this.attracted = true;
    }

    if (this.attracted) {
      const step = Math.min(PICKUP_SPEED * dt, distance);
      this.position.lerp(ship.position, distance > Number.EPSILON ? step / distance : 1);
    } else {
      this.position.copy(projectToSurface(
        this.position,
        this.planet.getCenter(),
        this.planet.getRadius() + PICKUP_HOVER,
      ));
    }

    const collectRadius = (ship.radius ?? ship.getRadius?.() ?? 2) + 0.5;
    if (ship.position.distanceTo(this.position) < collectRadius) {
      this.alive = false;
      this.collected = true;
      return this.value;
    }

    this.lifetime -= dt;
    if (this.lifetime <= 0) {
      this.alive = false;
    }

    return 0;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
