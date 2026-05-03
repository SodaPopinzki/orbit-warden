import * as THREE from 'three';
import { ALERT_COLOR } from '../config.js';
import { projectToSurface, surfaceUp } from '../world/sphericalMath.js';

const HAZARD_HOVER = 0.1;

const HAZARD_PARAMS = {
  lava_pool: {
    lifetime: 4,
    radius: 2,
    dotPerSecond: 4,
    color: ALERT_COLOR,
  },
};

export class Hazard {
  constructor(scene, planet, position, hazardType = 'lava_pool', params = {}) {
    this.scene = scene;
    this.planet = planet;
    this.hazardType = hazardType;
    const defaults = HAZARD_PARAMS[hazardType] ?? HAZARD_PARAMS.lava_pool;
    this.params = { ...defaults, ...params };
    this.lifetime = this.params.lifetime;
    this.radius = this.params.radius;
    this.dotPerSecond = this.params.dotPerSecond;
    this.alive = true;

    const geometry = new THREE.CircleGeometry(this.radius, 32);
    const material = new THREE.MeshStandardMaterial({
      color: this.params.color,
      emissive: this.params.color,
      emissiveIntensity: 1.1,
      roughness: 0.5,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.position = this.mesh.position;
    this.position.copy(projectToSurface(
      position,
      planet.getCenter(),
      planet.getRadius() + HAZARD_HOVER,
    ));
    scene.add(this.mesh);
    this.orient();
  }

  update(dt, ship, now = 0) {
    if (!this.alive) {
      return;
    }

    this.lifetime -= dt;
    if (ship?.alive && ship.position.distanceTo(this.position) < this.radius + ship.getRadius()) {
      ship.takeDamage(this.dotPerSecond * dt, now, {
        ignoreInvulnerability: true,
        ignoreShield: true,
        invulnerableSeconds: 0,
      });
    }

    const fade = Math.max(this.lifetime / Math.max(this.params.lifetime, Number.EPSILON), 0);
    this.mesh.material.opacity = 0.25 + fade * 0.55;
    this.alive = this.lifetime > 0;
  }

  orient() {
    const up = surfaceUp(this.position, this.planet.getCenter());
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
  }

  getRadius() {
    return this.radius;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
